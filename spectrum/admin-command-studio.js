window.GitmappAdminCommandStudio = function ({ React, html, Icon, api, copyText, toast, go }) {
  const { useState, useEffect, useCallback, useRef } = React;
  const Aurora = window.GitmappDotAurora ? window.GitmappDotAurora({ React, html }) : null;
  const AuroraState = window.GitmappDotAuroraState || null;
  const Chrome = typeof window.GitmappAntigravityChrome?.create === "function"
    ? window.GitmappAntigravityChrome.create({ React, html, Icon, api, toast })
    : (window.__gmChrome || null);
  const PALETTE_STORE_KEY = "gm_agent_palettes_v1";

  function validPaletteId(raw) {
    const id = String(raw || "").trim().toLowerCase();
    return AuroraState?.PALETTES?.[id] ? id : "";
  }

  function readAgentPalettes() {
    try {
      const parsed = JSON.parse(localStorage.getItem(PALETTE_STORE_KEY) || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      const clean = {};
      for (const [k, v] of Object.entries(parsed)) {
        const pal = validPaletteId(v);
        if (k && pal) clean[String(k).slice(0, 64)] = pal;
      }
      return clean;
    } catch {
      return {};
    }
  }

  function writeAgentPalette(agentKey, paletteId) {
    const pal = validPaletteId(paletteId);
    if (!agentKey || !pal) return readAgentPalettes();
    const next = { ...readAgentPalettes(), [String(agentKey).slice(0, 64)]: pal };
    try {
      localStorage.setItem(PALETTE_STORE_KEY, JSON.stringify(next));
    } catch {}
    return next;
  }

  function defaultAgentPalette(agent) {
    if (!agent) return "aurora";
    const hay = `${agent.name || ""} ${agent.assistantName || ""}`.toLowerCase();
    return /eczab2b|oti/.test(hay) ? "turkuaz" : "aurora";
  }

  function hashAgentQuery() {
    try {
      const q = (location.hash.split("?")[1] || "");
      return new URLSearchParams(q).get("ajan") || "";
    } catch {
      return "";
    }
  }

  function normalizeStageOutput(raw) {
    if (!raw || typeof raw !== "object") return null;
    const kind = ["report", "presentation", "showcase"].includes(raw.kind) ? raw.kind : "report";
    const kpis = Array.isArray(raw.kpis)
      ? raw.kpis
      : Array.isArray(raw.metrics)
        ? raw.metrics.map(m => ({ label: m.label, value: m.value, tone: m.tone || "info" }))
        : [];
    const slides = Array.isArray(raw.slides)
      ? raw.slides.map(s => ({
          title: s.title || "Slayt",
          subtitle: s.subtitle || s.note || "",
          bullets: Array.isArray(s.bullets) ? s.bullets : (s.body ? String(s.body).split(/\n+/).filter(Boolean) : []),
          metric: s.metric || null
        }))
      : [];
    const charts = Array.isArray(raw.charts)
      ? raw.charts
      : (Array.isArray(raw.bars) && raw.bars.length
        ? [{ title: raw.title || "Gösterim", bars: raw.bars.map(b => ({ label: b.label, value: Number(b.value) || 0, max: Math.max(10, ...raw.bars.map(x => Number(x.value) || 0)), tone: b.tone || "info" })) }]
        : []);
    const sections = Array.isArray(raw.sections)
      ? raw.sections
      : (raw.summary || raw.markdown
        ? [{ title: raw.title || "Yönetim Özeti", items: [{ title: raw.summary || "Özet", detail: raw.markdown || "", badge: kind, tone: "info" }] }]
        : []);
    return {
      id: raw.id || ("out-" + Date.now().toString(36)),
      kind,
      title: raw.title || "Yönetim Komuta Çıktısı",
      subtitle: raw.subtitle || raw.summary || "",
      source: raw.source || (raw.type === "admin_command_output" ? "ai_komuta" : "telemetri"),
      generatedAt: raw.generatedAt || new Date().toISOString().slice(0, 19).replace("T", " "),
      kpis,
      sections,
      slides,
      charts,
      warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
      markdown: raw.markdown || ""
    };
  }

  function outputToMarkdown(out) {
    if (!out) return "";
    const lines = [`# ${out.title}`];
    if (out.subtitle) lines.push("", out.subtitle);
    if (out.kpis?.length) {
      lines.push("", "## Temel Göstergeler");
      for (const k of out.kpis) lines.push(`- **${k.label}:** ${k.value}`);
    }
    if (out.sections?.length) {
      for (const s of out.sections) {
        lines.push("", `## ${s.title}`);
        for (const it of (s.items || [])) lines.push(`- **${it.title}**${it.badge ? ` [${it.badge}]` : ""}: ${it.detail || ""}`);
      }
    }
    if (out.slides?.length) {
      lines.push("", "## Sunum Slaytları");
      out.slides.forEach((sl, idx) => {
        lines.push(`### Slayt ${idx + 1}: ${sl.title}`);
        if (sl.subtitle) lines.push(sl.subtitle);
        for (const b of (sl.bullets || [])) lines.push(`- ${b}`);
      });
    }
    if (out.warnings?.length) {
      lines.push("", "## Notlar / Uyarılar");
      for (const w of out.warnings) lines.push(`- ${w}`);
    }
    return lines.join("\n");
  }

  function AdminCommandStudio({ user }) {
    const [overview, setOverview] = useState(null);
    const [selectedAgentId, setSelectedAgentId] = useState(() => hashAgentQuery() || window.__gmSelectedFleetAgent?.id || "");
    const [conv, setConv] = useState(null);
    const [merkezMsgs, setMerkezMsgs] = useState([]);
    const [activeOutput, setActiveOutput] = useState(() => normalizeStageOutput(window.__gmLastAdminOutput) || null);
    const [stageTab, setStageTab] = useState(() => (window.__gmLastAdminOutput?.kind && ["report", "presentation", "showcase"].includes(window.__gmLastAdminOutput.kind) ? window.__gmLastAdminOutput.kind : "report"));
    const [slideIdx, setSlideIdx] = useState(0);
    const [chatMode, setChatMode] = useState("chat");
    const [draft, setDraft] = useState("");
    const [busy, setBusy] = useState("");
    const [addOpen, setAddOpen] = useState(false);
    const [addMode, setAddMode] = useState("app");
    const [newName, setNewName] = useState("");
    const [newAssistant, setNewAssistant] = useState("Uygulama Ajanı");
    const [newRuntime, setNewRuntime] = useState("supabase-edge");
    const [newSiteUrl, setNewSiteUrl] = useState("");
    const [newBridgeUrl, setNewBridgeUrl] = useState("");
    const [newEnv, setNewEnv] = useState("canli");
    const [presetSecret, setPresetSecret] = useState(null);
    const [rotatedToken, setRotatedToken] = useState(null);
    const [bridgeForm, setBridgeForm] = useState({ assistantName: "", siteUrl: "", bridgeUrl: "", bridgeSecret: "", bridgeMode: "hybrid", bridgeRuntime: "" });
    const [orderTitle, setOrderTitle] = useState("");
    const [orderCmd, setOrderCmd] = useState("");
    const [previewLive, setPreviewLive] = useState(false);
    const [dotLive, setDotLive] = useState(() => window.__gmDotLiveState || null);
    const [agentPalettes, setAgentPalettes] = useState(() => readAgentPalettes());
    const logRef = useRef(null);

    const agents = overview?.fleetAgents || [];
    const eczaAgent = agents.find(a => /eczab2b/i.test(a.name || "") || /^oti$/i.test(String(a.assistantName || "").trim()));
    const crmAgent = agents.find(a => /order\s*os\s*flow/i.test(a.name || "") || /^oti\s+crm$/i.test(String(a.assistantName || "").trim()) || /crm\.eczabirlik\.com/i.test(a.siteUrl || ""));
    const selectedAgent = selectedAgentId ? (agents.find(a => a.id === selectedAgentId) || conv?.agent || null) : null;
    const paletteOptions = Object.values(AuroraState?.PALETTES || {});
    const paletteOf = (key, agent) => agentPalettes[key] || defaultAgentPalette(agent);
    const activeAgentKey = selectedAgentId || "merkez";
    const activePalette = paletteOf(activeAgentKey, selectedAgent);
    const pickAgentPalette = (palId) => setAgentPalettes(writeAgentPalette(activeAgentKey, palId));

    const selectServer = useCallback((nextId, nextName = "") => {
      const cleanId = String(nextId || "").trim();
      setSelectedAgentId(cleanId);
      setPresetSecret(null);
      setRotatedToken(null);
      setPreviewLive(false);
      if (cleanId) {
        try { window.__gmSelectedFleetAgent = { id: cleanId, name: nextName || cleanId }; } catch {}
        window.dispatchEvent(new CustomEvent("gm:admin-fleet-select", { detail: { agentId: cleanId, agentName: nextName || cleanId } }));
      } else {
        try { window.__gmSelectedFleetAgent = { id: "", name: "" }; } catch {}
        window.dispatchEvent(new CustomEvent("gm:admin-fleet-select", { detail: { agentId: "", agentName: "" } }));
      }
    }, []);

    const loadOverview = useCallback(async () => {
      try {
        const j = await api("GET", "/api/admin/command-center/overview");
        setOverview(j);
        if (!window.__gmLastAdminOutput && !selectedAgentId && j?.defaultOutput) {
          setActiveOutput(prev => prev || normalizeStageOutput(j.defaultOutput));
        }
        return j;
      } catch (err) {
        toast?.(err?.message || "Yönetim komuta verisi alınamadı.");
        return null;
      }
    }, [selectedAgentId, toast]);

    const loadConversation = useCallback(async (agentId) => {
      if (!agentId) {
        setConv(null);
        return null;
      }
      try {
        const j = await api("GET", "/api/admin/fleet/agents/" + encodeURIComponent(agentId) + "/conversation");
        setConv(j);
        if (j?.agent) {
          setBridgeForm({
            assistantName: j.agent.assistantName || "",
            siteUrl: j.agent.siteUrl || "",
            bridgeUrl: j.agent.bridgeUrl || "",
            bridgeSecret: "",
            bridgeMode: j.agent.bridgeMode || "hybrid",
            bridgeRuntime: j.agent.bridgeRuntime || ""
          });
        }
        if (j?.latestOutput && !window.__gmLastAdminOutput) {
          setActiveOutput(normalizeStageOutput(j.latestOutput));
        }
        return j;
      } catch (err) {
        toast?.(err?.message || "Sunucu ajanı sohbeti yüklenemedi.");
        return null;
      }
    }, [toast]);

    useEffect(() => {
      void loadOverview();
      api("GET", "/api/admin/dot/state?project=").then(st => {
        if (Array.isArray(st?.messages)) setMerkezMsgs(st.messages);
      }).catch(() => {});
    }, [loadOverview]);

    useEffect(() => {
      if (selectedAgentId) {
        void loadConversation(selectedAgentId);
      } else {
        setConv(null);
        if (overview?.defaultOutput && !window.__gmLastAdminOutput) {
          setActiveOutput(normalizeStageOutput(overview.defaultOutput));
        }
      }
    }, [selectedAgentId, loadConversation]);

    useEffect(() => {
      const onOut = e => {
        const norm = normalizeStageOutput(e?.detail);
        if (!norm) return;
        setActiveOutput(norm);
        if (["report", "presentation", "showcase"].includes(norm.kind)) {
          setStageTab(norm.kind);
          setSlideIdx(0);
        }
      };
      const onFleet = e => {
        const id = String(e?.detail?.agentId || "").trim();
        if (id && id !== selectedAgentId) setSelectedAgentId(id);
      };
      const onRefresh = () => {
        void loadOverview();
        if (selectedAgentId) void loadConversation(selectedAgentId);
      };
      const onHash = () => {
        const qId = hashAgentQuery();
        if (qId && qId !== selectedAgentId) setSelectedAgentId(qId);
      };
      const onLive = e => setDotLive(e?.detail || null);
      addEventListener("gm:admin-command-output", onOut);
      addEventListener("gm:admin-fleet-select", onFleet);
      addEventListener("gm:admin-fleet-refresh", onRefresh);
      addEventListener("hashchange", onHash);
      addEventListener("gm:dot-live-state", onLive);
      return () => {
        removeEventListener("gm:admin-command-output", onOut);
        removeEventListener("gm:admin-fleet-select", onFleet);
        removeEventListener("gm:admin-fleet-refresh", onRefresh);
        removeEventListener("hashchange", onHash);
        removeEventListener("gm:dot-live-state", onLive);
      };
    }, [selectedAgentId, loadOverview, loadConversation]);

    const setupPreset = async (presetKey, fallbackLabel = "Uygulama Ajanı") => {
      setBusy("preset-" + presetKey);
      try {
        const res = await api("POST", "/api/admin/fleet/presets/" + encodeURIComponent(presetKey), {});
        await loadOverview();
        if (res?.agent?.id) {
          selectServer(res.agent.id, res.agent.name + " · " + (res.agent.assistantName || fallbackLabel));
          await loadConversation(res.agent.id);
          setStageTab("bridge");
        }
        if (res?.created && res?.token) {
          setPresetSecret({ token: res.token, code: res.code, hub: res.hub });
          toast?.(`${res?.agent?.name || fallbackLabel} köprüsü hazırlandı. Tek seferlik anahtarı kaydedin.`);
        } else {
          toast?.(`${res?.agent?.name || fallbackLabel} seçildi.`);
        }
      } catch (err) {
        toast?.(err?.message || `${fallbackLabel} kurulumu başarısız.`);
      } finally {
        setBusy("");
      }
    };

    const addServer = async e => {
      e?.preventDefault?.();
      if (!newName.trim()) return;
      setBusy("addServer");
      try {
        const res = addMode === "app"
          ? await api("POST", "/api/admin/fleet/presets/custom", {
              name: newName.trim(),
              assistantName: newAssistant.trim() || "Uygulama Ajanı",
              runtime: newRuntime,
              env: newEnv,
              siteUrl: newSiteUrl.trim(),
              bridgeUrl: newBridgeUrl.trim()
            })
          : await api("POST", "/api/admin/fleet/agents", { name: newName.trim(), env: newEnv });
        setNewName("");
        setNewSiteUrl("");
        setNewBridgeUrl("");
        setAddOpen(false);
        await loadOverview();
        if (res?.agent?.id) {
          selectServer(res.agent.id, res.agent.name + (res.agent.assistantName ? " · " + res.agent.assistantName : ""));
          if (res?.token || res?.code) setPresetSecret({ token: res.token, code: res.code, hub: res.hub });
          await loadConversation(res.agent.id);
          setStageTab("bridge");
        }
        toast?.(addMode === "app" ? "Yeni Uygulama Ajanı eklendi." : "Yeni sunucu ajanı eklendi.");
      } catch (err) {
        toast?.(err?.message || "Ajan eklenemedi.");
      } finally {
        setBusy("");
      }
    };

    const sendChat = async (overrideText = null, overrideMode = null) => {
      const text = String(overrideText ?? draft).trim();
      const modeVal = overrideMode || chatMode;
      if (!text || busy) return;
      setBusy("chat");
      try {
        if (selectedAgentId) {
          const res = await api("POST", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/chat", {
            text,
            channel: "text",
            requestedOutput: modeVal
          });
          if (overrideText === null) setDraft("");
          await loadConversation(selectedAgentId);
          if (res?.output) {
            const norm = normalizeStageOutput(res.output);
            setActiveOutput(norm);
            window.__gmLastAdminOutput = norm;
            if (["report", "presentation", "showcase"].includes(norm.kind)) {
              setStageTab(norm.kind);
              setSlideIdx(0);
            }
          }
          if (res?.orderProposal) {
            toast?.(`Yeni emir onayı bekliyor: ${res.orderProposal.title}`);
          }
        } else {
          const id = "adm-" + Date.now().toString(36);
          const userMsg = { id, role: "user", channel: "text", text, at: Date.now() };
          setMerkezMsgs(prev => [...prev, userMsg]);
          if (overrideText === null) setDraft("");
          const res = await api("POST", "/api/admin/dot/chat", {
            ...userMsg,
            project: "",
            studio: false,
            policy: "auto",
            screen: "yonetim-komuta",
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone
          });
          setMerkezMsgs(prev => [...prev, { id: res?.id || ("adm-r-" + Date.now().toString(36)), role: "assistant", channel: "text", text: res?.text || "Yanıt alındı.", at: Date.now() }]);
          const outAction = Array.isArray(res?.uiActions) ? res.uiActions.find(a => a.type === "admin_command_output") : null;
          if (outAction) {
            const norm = normalizeStageOutput(outAction);
            setActiveOutput(norm);
            window.__gmLastAdminOutput = norm;
            if (["report", "presentation", "showcase"].includes(norm.kind)) setStageTab(norm.kind);
          } else if (modeVal !== "chat") {
            const gen = await api("POST", "/api/admin/command-center/output", { kind: modeVal, fleetAgentId: "", topic: text });
            if (gen?.output) {
              const norm = normalizeStageOutput(gen.output);
              setActiveOutput(norm);
              window.__gmLastAdminOutput = norm;
              setStageTab(modeVal);
              setSlideIdx(0);
            }
          }
        }
        requestAnimationFrame(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight; });
      } catch (err) {
        toast?.(err?.message || "Mesaj gönderilemedi.");
      } finally {
        setBusy("");
      }
    };

    const generateOutput = async (kind) => {
      setBusy("out-" + kind);
      try {
        const res = await api("POST", "/api/admin/command-center/output", {
          kind,
          fleetAgentId: selectedAgentId || "",
          topic: draft.trim() || ""
        });
        if (res?.output) {
          const norm = normalizeStageOutput(res.output);
          setActiveOutput(norm);
          window.__gmLastAdminOutput = norm;
          setStageTab(kind);
          setSlideIdx(0);
        }
      } catch (err) {
        toast?.(err?.message || "Çıktı üretilemedi.");
      } finally {
        setBusy("");
      }
    };

    const saveBridge = async e => {
      e?.preventDefault?.();
      if (!selectedAgentId) return;
      const cleanBridgeUrl = String(bridgeForm.bridgeUrl || "").trim();
      if (cleanBridgeUrl && cleanBridgeUrl.includes("@") && !/^https?:\/\//i.test(cleanBridgeUrl)) {
        toast?.("Doğrudan Köprü URL alanına e-posta yerine uygulamanın https://.../gitmapp-bridge adresini yazın (veya boş bırakın).");
        return;
      }
      setBusy("bridgeSave");
      try {
        await api("PUT", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/bridge", {
          assistantName: bridgeForm.assistantName,
          siteUrl: bridgeForm.siteUrl,
          bridgeUrl: cleanBridgeUrl,
          bridgeMode: bridgeForm.bridgeMode,
          bridgeRuntime: bridgeForm.bridgeRuntime,
          ...(bridgeForm.bridgeSecret.trim() ? { bridgeSecret: bridgeForm.bridgeSecret.trim() } : {})
        });
        setBridgeForm(f => ({ ...f, bridgeSecret: "" }));
        await loadOverview();
        await loadConversation(selectedAgentId);
        toast?.("Uygulama Ajanı köprü ayarları kaydedildi.");
      } catch (err) {
        toast?.(err?.message || "Köprü kaydedilemedi.");
      } finally {
        setBusy("");
      }
    };

    const rotateBridgeToken = async () => {
      if (!selectedAgentId || selectedAgent?.id === "yerel") return;
      if (!window.confirm("Yeni Ajan Filosu anahtarı (gfa_…) üretilecek; eski anahtar geçersiz olur. Devam edilsin mi?")) return;
      setBusy("rotate");
      try {
        const res = await api("POST", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/rotate", {});
        if (res?.token) {
          setRotatedToken({ token: res.token, hub: res.hub || "" });
          toast?.("Yeni Ajan Filosu anahtarı (gfa_…) üretildi; aşağıdan kopyalayın.");
        }
        await loadOverview();
        await loadConversation(selectedAgentId);
      } catch (err) {
        toast?.(err?.message || "Ajan Filosu anahtarı üretilemedi.");
      } finally {
        setBusy("");
      }
    };

    const testBridge = async () => {
      if (!selectedAgentId) return;
      setBusy("ping");
      try {
        const res = await api("POST", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/bridge/test", {});
        await loadOverview();
        await loadConversation(selectedAgentId);
        if (res?.ok) toast?.(`Köprü bağlantısı başarılı (${res.latencyMs || 0} ms).`);
        else toast?.(res?.error || "Köprü yanıt vermedi.");
      } catch (err) {
        toast?.(err?.message || "Köprü testi başarısız.");
      } finally {
        setBusy("");
      }
    };

    const sendSafeScanOrder = async () => {
      if (!selectedAgentId) return;
      setBusy("scanOrder");
      try {
        const res = await api("POST", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/orders", {
          op: "scan",
          title: "Güvenli sistem taraması"
        });
        await loadConversation(selectedAgentId);
        const order = res?.order;
        const asstName = selectedAgent?.assistantName || "Uygulama Ajanı";
        toast?.(order?.status === "hata" ? order.result_text || "Tarama başarısız oldu."
          : order?.status === "onaylandi_kuyrukta" ? `Tarama kuyrukta. ${asstName} yanıtı bekleniyor.`
          : order?.status === "tamam" ? "Güvenli tarama tamamlandı." : "Tarama komutu gönderildi.");
      } catch (err) {
        toast?.(err?.message || "Tarama emri gönderilemedi.");
      } finally {
        setBusy("");
      }
    };

    const createCustomOrder = async e => {
      e?.preventDefault?.();
      if (!selectedAgentId || orderCmd.trim().length < 3) return;
      setBusy("customOrder");
      try {
        await api("POST", "/api/admin/fleet/agents/" + encodeURIComponent(selectedAgentId) + "/orders", {
          title: orderTitle.trim() || orderCmd.trim().slice(0, 80),
          commandText: orderCmd.trim()
        });
        setOrderTitle("");
        setOrderCmd("");
        await loadConversation(selectedAgentId);
        toast?.("Emir İnsan Onayı kuyruğuna eklendi.");
      } catch (err) {
        toast?.(err?.message || "Emir oluşturulamadı.");
      } finally {
        setBusy("");
      }
    };

    const decideOrder = async (oid, approve) => {
      if (!selectedAgentId) return;
      setBusy("decide-" + oid);
      try {
        const res = await api("POST", `/api/admin/fleet/agents/${encodeURIComponent(selectedAgentId)}/orders/${encodeURIComponent(oid)}/decide`, {
          approve
        });
        await loadOverview();
        await loadConversation(selectedAgentId);
        toast?.(approve ? `Emir onaylandı (${res?.order?.status || "tamam"})` : "Emir reddedildi.");
      } catch (err) {
        toast?.(err?.message || "Emir kararı işlenemedi.");
      } finally {
        setBusy("");
      }
    };

    const startLiveVoice = event => {
      window.GitmappDotAudio?.unlock?.();
      dispatchEvent(new CustomEvent("gm:dot-open", {
        detail: {
          dock: true,
          autoVoice: true,
          liveSideChat: true,
          persona: "git",
          fleetAgentId: selectedAgentId || "",
          fleetAgentName: selectedAgent ? (selectedAgent.name + (selectedAgent.assistantName ? " · " + selectedAgent.assistantName : "")) : "",
          trigger: event?.currentTarget
        }
      }));
    };

    const messages = selectedAgentId ? (conv?.messages || []) : merkezMsgs;
    const orders = conv?.orders || [];
    const pendingOrders = orders.filter(o => o.status === "onay_bekliyor");
    const guide = conv?.connectorGuide;
    const slides = activeOutput?.slides || [];
    const safeSlideIdx = slides.length ? Math.max(0, Math.min(slideIdx, slides.length - 1)) : 0;
    const activeSlide = slides[safeSlideIdx] || null;
    const isLiveActive = !!(dotLive && dotLive.open && !dotLive.minimized && (dotLive.ready || dotLive.speechActive || ["connecting", "ready", "listening", "speaking"].includes(dotLive.status)));
    const quickPrompts = selectedAgent
      ? [
          "Bugünün satış ve sipariş özetini raporla",
          "Yönetici sunumu hazırla",
          "Canlı sistem ve stok sağlık durumu nedir?"
        ]
      : [
          "Tüm şirketlerin operasyon ve SLA raporunu çıkar",
          "Order OS Flow CRM · Oti CRM ile durumu incele",
          "EczaB2B · Oti ile durumu incele"
        ];

    return html`<section class="gm-acs-wrap" aria-label="Yönetim Komuta ve Uygulama Ajanları Stüdyosu">
      <header class="gm-acs-hero">
        <div class="gm-acs-hero-title">
          <h1><${Icon} n="shield" s=${21}/> Yönetim Komuta & Uygulama Ajanları
            ${selectedAgent
              ? html`<span class="gm-acs-badge is-ok">${selectedAgent.name} · ${selectedAgent.assistantName || "Ajan"}</span>`
              : html`<span class="gm-acs-badge">Gitmapp Merkez (Git · Gemini)</span>`}
          </h1>
          <p>Yönetim ekibine özel canlı sesli ve yazılı komuta merkezi: rapor, sunum, gösterim üretin ve bağlı uygulama ajanlarıyla (${selectedAgent?.assistantName || "EczaB2B · Oti, Order OS Flow · Oti CRM"}) doğrudan konuşun.</p>
        </div>
        <div class="gm-acs-hero-actions">
          <button type="button" class="gm-acs-pill-btn is-primary" disabled=${busy === "preset-eczab2b"} onClick=${() => setupPreset("eczab2b", "EczaB2B · Oti")}>
            <${Icon} n="zap" s=${15}/> ${busy === "preset-eczab2b" ? "Hazırlanıyor…" : eczaAgent ? "EczaB2B · Oti Aç" : "EczaB2B · Oti Kur / Bağla"}
          </button>
          <button type="button" class="gm-acs-pill-btn is-primary" disabled=${busy === "preset-order-os-flow"} onClick=${() => setupPreset("order-os-flow", "Order OS Flow CRM · Oti CRM")}>
            <${Icon} n="zap" s=${15}/> ${busy === "preset-order-os-flow" ? "Hazırlanıyor…" : crmAgent ? "CRM · Oti CRM Aç" : "CRM · Oti CRM Kur / Bağla"}
          </button>
          <button type="button" class="gm-acs-pill-btn is-voice" onClick=${startLiveVoice}>
            <${Icon} n="headphones" s=${15}/> ${isLiveActive ? "Canlı Ses Açık" : "Canlı Sesle Yönet"}
          </button>
          <button type="button" class="gm-acs-pill-btn" onClick=${() => setAddOpen(v => !v)}>
            <${Icon} n="plus" s=${15}/> Uygulama Ajanı Ekle
          </button>
        </div>
      </header>

      <div class="gm-acs-servers" role="group" aria-label="Uygulama ve sunucu ajanı seçici">
        <button type="button" class=${"gm-acs-server-pill" + (!selectedAgentId ? " is-selected" : "")} aria-pressed=${!selectedAgentId} onClick=${() => selectServer("")}>
          ${Aurora?.AgentIcon
            ? html`<${Aurora.AgentIcon} name="Gitmapp Merkez" size=${24} status="ok" state=${!selectedAgentId ? (busy ? "thinking" : "listening") : "idle"} palette=${paletteOf("merkez", null)}/>`
            : html`<span class="gm-acs-dot is-ok" aria-hidden="true"></span>`}
          <span>Gitmapp Merkez</span>
          <small>Git · Gemini (${overview?.stats?.fleetAgents || 0} ajan)</small>
        </button>
        ${agents.map(a => {
          const st = a.online || a.bridgeLastOk ? "ok" : a.hasBridgeUrl ? "warn" : "off";
          const palId = paletteOf(a.id, a);
          return html`<button type="button" key=${a.id}
            class=${"gm-acs-server-pill" + (selectedAgentId === a.id ? " is-selected" : "")}
            aria-pressed=${selectedAgentId === a.id}
            onClick=${() => selectServer(a.id, a.name + (a.assistantName ? " · " + a.assistantName : ""))}>
            ${Aurora?.AgentIcon
              ? html`<${Aurora.AgentIcon} name=${a.assistantName || a.name} size=${24} status=${st} state=${selectedAgentId === a.id ? (busy ? "thinking" : "listening") : "idle"} palette=${palId}/>`
              : html`<span class=${"gm-acs-dot " + (st === "ok" ? "is-ok" : st === "warn" ? "is-warn" : "")} aria-hidden="true"></span>`}
            <span>${a.name}</span>
            <small>${a.assistantName || (a.id === "yerel" ? "Core" : "Ajan")}${a.bridgeRuntime ? ` · ${a.bridgeRuntime}` : (a.hasBridgeUrl ? " · V2 Köprü" : "")}</small>
          </button>`;
        })}
      </div>

      ${presetSecret && html`<div class="gm-acs-banner" role="status">
        <strong>Tek seferlik Uygulama Ajanı anahtarı hazır (kaydedin — güvenlik gereği bir daha gösterilmez):</strong>
        <div class="gm-acs-token-row">
          <input class="in" readonly aria-label="Ajan Bearer anahtarı" value=${presetSecret.token || ""} onFocus=${e => e.target.select()}/>
          <button type="button" class="btn s" onClick=${() => copyText?.(presetSecret.token || "", toast, "Ajan anahtarı kopyalandı")}>Anahtarı Kopyala</button>
          ${presetSecret.code && html`<button type="button" class="btn g s" onClick=${() => copyText?.(presetSecret.code, toast, "Filo bağlantı kodu kopyalandı")}>Bağlantı Kodunu Kopyala</button>`}
        </div>
      </div>`}

      ${addOpen && html`<form class="gm-acs-section-card" onSubmit=${addServer}>
        <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <h3 style=${{ margin: 0 }}>Yeni Uygulama Ajanı / Sunucu Bağla</h3>
          <div class="gm-acs-chips" role="group" aria-label="Ajan türü">
            <button type="button" class=${"gm-acs-chip" + (addMode === "app" ? " is-active" : "")} aria-pressed=${addMode === "app"} onClick=${() => setAddMode("app")}>Uygulama Ajanı (V2 Köprü)</button>
            <button type="button" class=${"gm-acs-chip" + (addMode === "server" ? " is-active" : "")} aria-pressed=${addMode === "server"} onClick=${() => setAddMode("server")}>Yalnız Sinyal Sunucusu</button>
          </div>
        </div>
        <div class="gm-acs-form-grid">
          <input class="in" aria-label="Uygulama veya sunucu adı" placeholder=${addMode === "app" ? "Ör. Order OS Flow CRM / Sipariş Portalı" : "Ör. İstanbul Depo ERP"} value=${newName} onInput=${e => setNewName(e.target.value)}/>
          <select class="in" aria-label="Ortam" value=${newEnv} onChange=${e => setNewEnv(e.target.value)}>
            <option value="canli">Canlı Ortam</option>
            <option value="musteri">Müşteri Sunucusu</option>
            <option value="test">Test Ortamı</option>
          </select>
          ${addMode === "app" && html`
            <input class="in" aria-label="Uygulama içindeki asistan adı" placeholder="Ör. Oti CRM / Portal Ajanı" value=${newAssistant} onInput=${e => setNewAssistant(e.target.value)}/>
            <select class="in" aria-label="Uygulama çalışma ortamı" value=${newRuntime} onChange=${e => setNewRuntime(e.target.value)}>
              <option value="supabase-edge">Supabase Edge Functions</option>
              <option value="node-vps">Node VPS / Nitro</option>
              <option value="custom-https">Özel HTTPS Sunucu</option>
            </select>
            <input class="in" type="url" aria-label="Uygulama canlı adresi" placeholder="https://uygulamaniz.com (isteğe bağlı)" value=${newSiteUrl} onInput=${e => setNewSiteUrl(e.target.value)}/>
            <input class="in" type="url" aria-label="Doğrudan Köprü V2 adresi" placeholder="https://.../gitmapp-bridge (isteğe bağlı)" value=${newBridgeUrl} onInput=${e => setNewBridgeUrl(e.target.value)}/>
          `}
        </div>
        <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="submit" class="btn s" disabled=${!newName.trim() || busy === "addServer"}>${addMode === "app" ? "Uygulama Ajanı Oluştur" : "Sunucu Ekle"}</button>
          <button type="button" class="btn g s" onClick=${() => setAddOpen(false)}>Vazgeç</button>
        </div>
      </form>`}

      <div class="gm-acs-grid">
        <div class="gm-acs-col">
          ${Chrome?.OtiNightVeil && html`<${Chrome.OtiNightVeil} active=${true} mood=${busy ? "thinking" : selectedAgent ? "listening" : "idle"} scope="panel" palette=${activePalette}/>`}
          <div class="gm-acs-col-head">
            <h2>
              ${Aurora?.AgentIcon
                ? html`<${Aurora.AgentIcon} name=${selectedAgent ? (selectedAgent.assistantName || selectedAgent.name) : "Oti Yönetim"} size=${28} status=${selectedAgent ? (selectedAgent.bridgeLastOk || selectedAgent.online ? "ok" : selectedAgent.hasBridgeUrl ? "warn" : "off") : "ok"} state=${busy ? "thinking" : "idle"} palette=${activePalette}/>`
                : html`<${Icon} n="chat" s=${17}/>`}
              ${selectedAgent ? `${selectedAgent.name} · ${selectedAgent.assistantName || "Ajan"} Sohbeti` : "Yönetim Asistanı Sohbeti"}
            </h2>
            <div class="gm-acs-head-right">
              ${paletteOptions.length > 0 && html`<div class="gm-acs-palettes" role="group" aria-label="Asistan rengi">
                ${paletteOptions.map(p => html`<button type="button" key=${p.id}
                  class="gm-acs-swatch"
                  style=${{ "--swatch": p.swatch }}
                  aria-label=${p.label + " rengi"}
                  title=${p.label}
                  aria-pressed=${activePalette === p.id}
                  onClick=${() => pickAgentPalette(p.id)}></button>`)}
              </div>`}
              <span class=${"gm-acs-badge " + (selectedAgent ? (selectedAgent.bridgeLastOk || selectedAgent.online ? "is-ok" : "is-warn") : "is-ok")}>
                ${selectedAgent ? (selectedAgent.hasBridgeUrl ? (selectedAgent.bridgeLastOk ? "Canlı Köprü" : "Köprü Ayarlı") : selectedAgent.online ? "Sinyal Çevrimiçi" : "Kuyruk / Telemetri") : "Git · Gemini Aktif"}
              </span>
            </div>
          </div>

          <div class="gm-acs-chips" role="group" aria-label="Konuşma modu">
            ${[["chat", "Sohbet & Emir"], ["report", "Rapor Üret"], ["presentation", "Sunum Hazırla"], ["showcase", "Gösterim"]].map(([k, lbl]) =>
              html`<button type="button" key=${k} class=${"gm-acs-chip" + (chatMode === k ? " is-active" : "")} aria-pressed=${chatMode === k} onClick=${() => setChatMode(k)}>${lbl}</button>`
            )}
          </div>

          <div class="gm-acs-chips" aria-label="Hızlı istemler">
            ${quickPrompts.map(q => html`<button type="button" key=${q} class="gm-acs-chip" disabled=${!!busy} onClick=${() => sendChat(q, /sunum/i.test(q) ? "presentation" : /rapor|durum/i.test(q) ? "report" : "chat")}>${q}</button>`)}
          </div>

          <div class="gm-acs-log" ref=${logRef} role="log" aria-live="polite" aria-label="Yönetim sohbet geçmişi">
            ${!messages.length && html`<div class="gm-acs-msg">
              <strong>${selectedAgent ? `${selectedAgent.name} (${selectedAgent.assistantName || "Ajan"}) hazır.` : "Yönetim Komuta & Geliştirme alanı hazır."}</strong>
              <span>Buradan doğrudan rapor, sunum slaytları veya görsel gösterim isteyebilir, alttaki ışıklı noktayla anında canlı sesli sohbete geçebilir ya da sağ sekmeden köprü ayarı yapabilirsiniz.</span>
            </div>`}
            ${messages.map((m, idx) => html`<article key=${m.id || idx} class=${"gm-acs-msg" + (m.role === "user" ? " is-user" : "")}>
              <div class="gm-acs-msg-meta">
                <b>${m.role === "user" ? (user?.name || "Yönetici") : (m.by || selectedAgent?.assistantName || "Gitmapp Yönetim")}</b>
                <span>${m.status || ""}${m.created ? " · " + String(m.created).slice(0, 16) : ""}</span>
              </div>
              <div>${m.text}</div>
              ${m.payload?.output && html`<div style=${{ marginTop: "4px" }}>
                <button type="button" class="gm-acs-chip is-active" onClick=${() => {
                  const norm = normalizeStageOutput(m.payload.output);
                  setActiveOutput(norm);
                  window.__gmLastAdminOutput = norm;
                  if (["report", "presentation", "showcase"].includes(norm.kind)) setStageTab(norm.kind);
                }}>Sahneye Aktar: ${m.payload.output.title || "Çıktı"}</button>
              </div>`}
            </article>`)}
          </div>

          ${pendingOrders.length > 0 && html`<div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
            ${pendingOrders.map(o => html`<div key=${o.id} class="gm-acs-approval" role="region" aria-label="Onay bekleyen sunucu emri">
              <div><strong>Onay Bekleyen Emir:</strong> ${o.title}</div>
              <div>${o.command_text}</div>
              <div class="gm-acs-approval-acts">
                <button type="button" class="btn s" disabled=${!!busy} onClick=${() => decideOrder(o.id, true)}>Onayla ve Gönder</button>
                <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => decideOrder(o.id, false)}>Reddet</button>
              </div>
            </div>`)}
          </div>`}

          <form class="gm-acs-composer" onSubmit=${e => { e.preventDefault(); void sendChat(); }}>
            <textarea aria-label="Yönetim komuta mesajı" placeholder=${selectedAgent ? `${selectedAgent.assistantName || selectedAgent.name} ajanına sor, rapor iste veya emir tasarla…` : "Yönetim asistanına rapor, sunum, geliştirme veya filo talimatı yaz…"}
              value=${draft}
              onInput=${e => setDraft(e.target.value)}
              onKeyDown=${e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendChat(); } }}></textarea>
            <div class="gm-acs-composer-bar">
              <small style=${{ color: "var(--acs-mut)", fontSize: "11.5px" }}>${selectedAgent ? `Hedef: ${selectedAgent.name} (${selectedAgent.assistantName || "Ajan"})` : "Hedef: Gitmapp Merkez"}</small>
              <div class="gm-acs-composer-actions">
                <button type="button" class=${"gm-prompt-live-dot" + (isLiveActive ? " is-live" : "")} aria-pressed=${isLiveActive} aria-label="Gitmapp Live yönetim sesli sohbetini başlat" title="Yönetim asistanıyla canlı konuş (yanda aç)" onClick=${startLiveVoice}>
                  <span class="gm-prompt-live-dot-core" aria-hidden="true"></span>
                </button>
                <button type="submit" class="btn s" disabled=${!draft.trim() || busy === "chat"} aria-label="Komutu gönder">${busy === "chat" ? "İletiliyor…" : "Gönder"}</button>
              </div>
            </div>
          </form>
        </div>

        <div class="gm-acs-col">
          <div class="gm-acs-col-head">
            <h2><${Icon} n="layers" s=${17}/> Çıktı & Operasyon Sahnesi</h2>
            <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <button type="button" class="gm-acs-chip" disabled=${!!busy} onClick=${() => generateOutput(stageTab === "presentation" || stageTab === "showcase" ? stageTab : "report")}>Sahneyi Tazele</button>
            </div>
          </div>

          <div class="gm-acs-tabs" role="tablist" aria-label="Çıktı sekmeleri">
            ${[["report", "Raporlar"], ["presentation", "Sunumlar"], ["showcase", "Gösterimler"], ["bridge", "Uygulama Köprüsü & Emirler"], ["dev", "Geliştirme"]].map(([k, lbl]) =>
              html`<button type="button" key=${k} role="tab" aria-selected=${stageTab === k} class=${"gm-acs-tab" + (stageTab === k ? " is-active" : "")} onClick=${() => {
                setStageTab(k);
                if (k === "presentation") setSlideIdx(0);
                const needsData = k === "report"
                  ? (!activeOutput || (!activeOutput.sections?.length && !activeOutput.kpis?.length))
                  : k === "presentation"
                    ? (!activeOutput || !activeOutput.slides?.length)
                    : k === "showcase"
                      ? (!activeOutput || !activeOutput.charts?.length)
                      : false;
                if (needsData) {
                  void generateOutput(k);
                }
              }}>${lbl}</button>`
            )}
          </div>

          ${stageTab === "report" && activeOutput && html`
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px", flexWrap: "wrap" }}>
              <div>
                <h3 style=${{ margin: "0 0 4px" }}>${activeOutput.title}</h3>
                <small style=${{ color: "var(--acs-mut)" }}>${activeOutput.subtitle} · Kaynak: ${activeOutput.source}</small>
              </div>
              <button type="button" class="btn g s" onClick=${() => copyText?.(outputToMarkdown(activeOutput), toast, "Rapor Markdown olarak kopyalandı")}>Markdown Kopyala</button>
            </div>
            ${activeOutput.warnings?.length > 0 && html`<div class="gm-acs-warn-box">${activeOutput.warnings.map((w, i) => html`<div key=${i}>• ${w}</div>`)}</div>`}
            ${activeOutput.kpis?.length > 0 && html`<div class="gm-acs-kpis">${activeOutput.kpis.map((k, i) => html`<div key=${i} class="gm-acs-kpi"><strong>${k.value}</strong><span>${k.label}</span></div>`)}</div>`}
            ${activeOutput.sections?.map((sec, si) => html`<div key=${si} class="gm-acs-section-card">
              <h3>${sec.title}</h3>
              ${(sec.items || []).map((it, ii) => html`<div key=${ii} class="gm-acs-item-row">
                <div style=${{ minWidth: 0, flex: "1 1 200px" }}><b>${it.title}</b>${it.detail && html`<div style=${{ color: "var(--acs-mut)", marginTop: "2px" }}>${it.detail}</div>`}</div>
                ${it.badge && html`<span class="gm-acs-badge">${it.badge}</span>`}
              </div>`)}
            </div>`)}
          `}

          ${stageTab === "presentation" && html`
            ${activeSlide ? html`
              <div class="gm-acs-slide">
                <div class="gm-acs-msg-meta">
                  <span class="gm-acs-badge">${activeOutput.title}</span>
                  <span>Slayt ${safeSlideIdx + 1} / ${slides.length}</span>
                </div>
                <h3>${activeSlide.title}</h3>
                ${activeSlide.subtitle && html`<p style=${{ margin: 0, color: "var(--acs-mut)" }}>${activeSlide.subtitle}</p>`}
                ${activeSlide.metric && html`<div class="gm-acs-kpi" style=${{ maxWidth: "240px" }}><strong>${activeSlide.metric.value}</strong><span>${activeSlide.metric.label}</span></div>`}
                <ul>${(activeSlide.bullets || []).map((b, i) => html`<li key=${i}>${b}</li>`)}</ul>
              </div>
              <div class="gm-acs-slide-nav">
                <button type="button" class="btn g s" disabled=${safeSlideIdx <= 0} onClick=${() => setSlideIdx(i => Math.max(0, i - 1))}>← Önceki</button>
                <div class="gm-acs-chips">${slides.map((s, i) => html`<button type="button" key=${i} class=${"gm-acs-chip" + (i === safeSlideIdx ? " is-active" : "")} aria-label=${"Slayt " + (i + 1)} onClick=${() => setSlideIdx(i)}>${i + 1}</button>`)}</div>
                <button type="button" class="btn g s" disabled=${safeSlideIdx >= slides.length - 1} onClick=${() => setSlideIdx(i => Math.min(slides.length - 1, i + 1))}>Sonraki →</button>
              </div>
            ` : html`<div class="empty">Sunum slaytları üretiliyor…</div>`}
          `}

          ${stageTab === "showcase" && html`
            <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
              <div><h3 style=${{ margin: 0 }}>${activeOutput?.title || "Canlı Gösterim"}</h3><small style=${{ color: "var(--acs-mut)" }}>Veri grafikleri ve hedef uygulama canlı önizlemesi</small></div>
              ${selectedAgent?.siteUrl && html`<button type="button" class="btn g s" onClick=${() => setPreviewLive(v => !v)}>${previewLive ? "Canlı Siteyi Gizle" : "Canlı Siteyi Göster"}</button>`}
            </div>
            ${(activeOutput?.charts || []).map((ch, ci) => html`<div key=${ci} class="gm-acs-section-card">
              <h3>${ch.title}</h3>
              <div class="gm-acs-bars">
                ${(ch.bars || []).map((b, bi) => {
                  const pct = Math.max(4, Math.min(100, Math.round((Number(b.value) || 0) / Math.max(1, Number(b.max) || 10) * 100)));
                  return html`<div key=${bi} class="gm-acs-bar-row">
                    <div style=${{ display: "flex", justifyContent: "space-between" }}><span>${b.label}</span><b>${b.value}</b></div>
                    <div class="gm-acs-bar-track"><div class="gm-acs-bar-fill" style=${{ width: pct + "%" }}></div></div>
                  </div>`;
                })}
              </div>
            </div>`)}
            ${previewLive && selectedAgent?.siteUrl && html`<iframe class="gm-acs-frame" title="Uzak Sunucu Canlı Sayfa" src=${selectedAgent.siteUrl} sandbox="allow-scripts allow-same-origin allow-forms" referrerpolicy="no-referrer"></iframe>`}
          `}

          ${stageTab === "bridge" && html`
            ${!selectedAgent ? html`
              <div class="gm-acs-section-card">
                <h3>Uygulama Ajanı Seçin veya Kurun</h3>
                <p style=${{ margin: 0, color: "var(--acs-mut)", fontSize: "13px" }}>Uzak uygulamalardaki yapay zekâ ajanlarıyla (EczaB2B · Oti, Order OS Flow CRM · Oti CRM veya özel HTTPS V2 uygulamaları) canlı konuşmak ve köprü ayarlamak için yukarıdan seçin ya da tek tıkla kurun.</p>
                <div style=${{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  <button type="button" class="btn s" disabled=${busy === "preset-eczab2b"} onClick=${() => setupPreset("eczab2b", "EczaB2B · Oti")}>EczaB2B · Oti Kur / Seç</button>
                  <button type="button" class="btn s" disabled=${busy === "preset-order-os-flow"} onClick=${() => setupPreset("order-os-flow", "Order OS Flow CRM · Oti CRM")}>Order OS Flow CRM · Oti CRM Kur / Seç</button>
                  <button type="button" class="btn g s" onClick=${() => { setAddMode("app"); setAddOpen(true); }}>Yeni Uygulama Ajanı Ekle</button>
                </div>
              </div>
            ` : html`
              <form class="gm-acs-section-card" autoComplete="off" onSubmit=${saveBridge}>
                <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <h3 style=${{ margin: 0 }}>${selectedAgent.name} Köprü Ayarları</h3>
                  <div style=${{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    ${selectedAgent.bridgeProtocol && html`<span class="gm-acs-badge is-ok">${selectedAgent.bridgeProtocol}</span>`}
                    ${selectedAgent.bridgeRuntime && html`<span class="gm-acs-badge">${selectedAgent.bridgeRuntime}</span>`}
                    ${Array.isArray(selectedAgent.bridgeCaps) && selectedAgent.bridgeCaps.slice(0, 4).map(c => html`<span key=${c} class="gm-acs-badge">${c}</span>`)}
                  </div>
                </div>
                <div class="gm-acs-form-grid">
                  <label class="gm-acs-field"><span>İçerideki Asistan Adı</span><input class="in" name="bridge_assistant_name" autoComplete="off" aria-label="Asistan adı" placeholder="Oti CRM / Uygulama Ajanı" value=${bridgeForm.assistantName} onInput=${e => setBridgeForm(f => ({ ...f, assistantName: e.target.value }))}/></label>
                  <label class="gm-acs-field"><span>Uygulama URL</span><input class="in" type="url" name="bridge_site_url" autoComplete="off" aria-label="Uygulama URL" placeholder="https://crm.eczabirlik.com" value=${bridgeForm.siteUrl} onInput=${e => setBridgeForm(f => ({ ...f, siteUrl: e.target.value }))}/></label>
                  <label class="gm-acs-field"><span>Doğrudan Köprü URL (Webhook V2)</span><input class="in" type="url" name="bridge_webhook_url" autoComplete="off" spellCheck=${false} aria-label="Doğrudan Köprü URL" placeholder="https://.../gitmapp-bridge" value=${bridgeForm.bridgeUrl} onInput=${e => setBridgeForm(f => ({ ...f, bridgeUrl: e.target.value }))}/></label>
                  <label class="gm-acs-field"><span>HMAC Paylaşılan Gizli Anahtar (İsteğe bağlı)</span><input class="in" type="password" name="bridge_hmac_secret" autoComplete="new-password" aria-label="Köprü gizli anahtarı" placeholder=${selectedAgent.hasBridgeSecret ? "Özel anahtar kayıtlı (değiştirmek için yazın)" : "İsteğe bağlı — boş bırakılırsa gfa_ anahtarından otomatik türetilir"} value=${bridgeForm.bridgeSecret} onInput=${e => setBridgeForm(f => ({ ...f, bridgeSecret: e.target.value }))}/></label>
                  <label class="gm-acs-field"><span>İletişim Kipi</span><select class="in" aria-label="Köprü kipi" value=${bridgeForm.bridgeMode} onChange=${e => setBridgeForm(f => ({ ...f, bridgeMode: e.target.value }))}>
                    <option value="hybrid">Hibrit (Direct + Poll)</option>
                    <option value="direct">Yalnız Doğrudan HTTPS</option>
                    <option value="poll">Yalnız Poll (Outbound)</option>
                  </select></label>
                  <label class="gm-acs-field"><span>Çalışma Ortamı</span><select class="in" aria-label="Köprü çalışma ortamı" value=${bridgeForm.bridgeRuntime || ""} onChange=${e => setBridgeForm(f => ({ ...f, bridgeRuntime: e.target.value }))}>
                    <option value="">Otomatik Algıla</option>
                    <option value="supabase-edge">Supabase Edge Functions</option>
                    <option value="node-vps">Node VPS / Nitro</option>
                    <option value="custom-https">Özel HTTPS Sunucu</option>
                  </select></label>
                </div>
                <div style=${{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "6px" }}>
                  <button type="submit" class="btn s" disabled=${!!busy}>Köprüyü Kaydet</button>
                  <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => setBridgeForm(f => ({ ...f, assistantName: "Oti", siteUrl: "https://eczab2b.com", bridgeUrl: "https://eczab2b.com/api/public/gitmapp-bridge", bridgeRuntime: "node-vps", bridgeSecret: "", bridgeMode: "hybrid" }))}>EczaB2B · Oti Doldur</button>
                  <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => setBridgeForm(f => ({ ...f, assistantName: "Oti CRM", siteUrl: "https://crm.eczabirlik.com", bridgeUrl: "https://xwgifzvpyjsxhkmalenr.supabase.co/functions/v1/gitmapp-bridge", bridgeRuntime: "supabase-edge", bridgeSecret: "", bridgeMode: "hybrid" }))}>CRM · Oti CRM Doldur</button>
                  ${selectedAgent.id !== "yerel" && html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${rotateBridgeToken}>${busy === "rotate" ? "Üretiliyor…" : "Filo Anahtarı Üret / Yenile (gfa_…)"}</button>`}
                  <button type="button" class="btn g s" disabled=${!!busy || !selectedAgent.hasBridgeUrl} onClick=${testBridge}>${busy === "ping" ? "Test Ediliyor…" : "Köprüyü Test Et (Ping)"}</button>
                  <button type="button" class="btn g s" disabled=${!!busy} onClick=${sendSafeScanOrder}>Hızlı Güvenli Tarama (scan)</button>
                </div>
                ${rotatedToken?.token && html`<div style=${{ marginTop: "10px", padding: "10px 12px", borderRadius: "10px", border: "1px solid var(--acs-bd, rgba(163,230,53,.35))", background: "rgba(163,230,53,.08)", fontSize: "12.5px" }}>
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <b>Yeni Filo Anahtarı (yalnız bir kez gösterilir — ${selectedAgent.name} GITMAPP_FLEET_TOKEN / GITMAPP_AGENT_KEY için):</b>
                    <button type="button" class="gm-acs-chip" onClick=${() => copyText?.(rotatedToken.token, toast, "gfa_ anahtarı kopyalandı")}>Kopyala</button>
                  </div>
                  <code style=${{ display: "block", marginTop: "6px", wordBreak: "break-all" }}>${rotatedToken.token}</code>
                </div>`}
              </form>

              <form class="gm-acs-section-card" onSubmit=${createCustomOrder}>
                <h3>Emir Ver (İnsan Onayı Korumalı)</h3>
                <div class="gm-acs-form-grid">
                  <input class="in" aria-label="Emir başlığı" placeholder="Emir başlığı (ör. Stok alarmı güncelle)" value=${orderTitle} onInput=${e => setOrderTitle(e.target.value)}/>
                  <input class="in" aria-label="Emir komutu" placeholder="Detaylı komut (ör. Kritik stok eşiğini yenile)" value=${orderCmd} onInput=${e => setOrderCmd(e.target.value)}/>
                </div>
                <div><button type="submit" class="btn s" disabled=${orderCmd.trim().length < 3 || !!busy}>Onaylı Emir Oluştur</button></div>
              </form>

              <div class="gm-acs-section-card">
                <h3>Emir Geçmişi (${orders.length})</h3>
                ${!orders.length ? html`<div style=${{ color: "var(--acs-mut)", fontSize: "12.5px" }}>Henüz emir gönderilmedi.</div>` : orders.map(o => html`<div key=${o.id} class="gm-acs-item-row">
                  <div style=${{ minWidth: 0, flex: "1 1 200px" }}>
                    <b>${o.title}</b> <span class="gm-acs-badge">${o.status}</span>
                    <div style=${{ color: "var(--acs-mut)", marginTop: "2px" }}>${o.result_text || o.command_text}</div>
                  </div>
                  ${o.status === "onay_bekliyor" && html`<div style=${{ display: "flex", gap: "6px" }}>
                    <button type="button" class="btn s" disabled=${!!busy} onClick=${() => decideOrder(o.id, true)}>Onayla ve Gönder</button>
                    <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => decideOrder(o.id, false)}>Reddet</button>
                  </div>`}
                </div>`)}
              </div>

              ${guide && html`<details class="gm-acs-section-card" open>
                <summary style=${{ cursor: "pointer", fontWeight: 700 }}>${guide.agentName || "Uygulama"} · ${guide.assistantName || "Uygulama Ajanı"} Bağlantı Rehberi${guide.protocol ? ` (${guide.protocol})` : ""}</summary>
                <div style=${{ fontSize: "12.5px", color: "var(--acs-mut)" }}>
                  <div><b>Doğrudan Köprü Ucu:</b> <code>${guide.directEndpoint || "(Henüz tanımlanmadı)"}</code></div>
                  ${guide.runtime && html`<div><b>Çalışma Ortamı:</b> <code>${guide.runtime}</code></div>`}
                  <div><b>Poll Ucu:</b> <code>${guide.pollEndpoint}</code></div>
                  <div><b>Yanıt Ucu:</b> <code>${guide.replyEndpoint}</code></div>
                  <div><b>Doğrudan Webhook Kipi:</b> <code style=${{ whiteSpace: "normal", overflowWrap: "anywhere" }}>${guide.webhookSpec}</code></div>
                </div>
                <div>
                  <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><small>${guide.assistantName || "Uygulama Ajanı"} V2 bağlantı protokolü ve kuyruk akışı</small><button type="button" class="gm-acs-chip" onClick=${() => copyText?.(guide.snippet || "", toast, "Bağlantı rehberi kopyalandı")}>Kopyala</button></div>
                  <pre class="gm-acs-pre" style=${{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>${guide.snippet || ""}</pre>
                </div>
              </details>`}
            `}
          `}

          ${stageTab === "dev" && html`
            <div class="gm-acs-section-card">
              <h3>Geliştirme & Kod Ajanı Durumu</h3>
              <p style=${{ margin: 0, color: "var(--acs-mut)", fontSize: "13px" }}>
                ${selectedAgent ? `${selectedAgent.name} · Bağlı geliştirme deposu: ${conv?.detail?.dev?.project?.repo || "Henüz bağlı değil (Filo › Geliştirme'den bağlanır)"}` : `Toplam bağlı filo sunucusu: ${overview?.stats?.fleetAgents || 0} · Kişisel ajan: ${overview?.stats?.personalAgents || 0}`}
              </p>
              ${conv?.detail?.dev?.sessions?.length > 0 && conv.detail.dev.sessions.slice(0, 6).map(s => html`<div key=${s.id} class="gm-acs-item-row">
                <span><b>${s.title}</b> · ${s.page || ""}</span>
                <span class="gm-acs-badge">${s.status}</span>
              </div>`)}
              <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "6px" }}>
                <button type="button" class="btn s" onClick=${() => go?.("kod-ajani")}>Kod Ajanı Workspace'i Aç</button>
                <button type="button" class="btn g s" onClick=${() => go?.("filo")}>Ajan Filosu Detayına Git</button>
              </div>
            </div>
          `}
        </div>
      </div>
    </section>`;
  }

  return { AdminCommandStudio };
};
