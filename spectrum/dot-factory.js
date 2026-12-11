(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

  window.GitmappDotFactory = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect } = React;

    // ==================== 1) DOT FABRİKASI (#dot-fabrika) ====================
    // v6.112: sohbet ortada ve geniş, canlı ekran yanda; Dot kartlarında durum/menü; kapsayıcı genişliğine göre düzen.
    const sqlDate = (s) => { const d = new Date(String(s || "").replace(" ", "T") + "Z"); return isNaN(d) ? null : d; };
    const ago = (s) => {
      const d = sqlDate(s); if (!d) return "";
      const m = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
      if (m < 1) return "az önce";
      if (m < 60) return `${m} dk önce`;
      const h = Math.round(m / 60);
      if (h < 24) return `${h} sa önce`;
      const g = Math.round(h / 24);
      return g < 30 ? `${g} gün önce` : d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
    };
    const shortDate = (s) => sqlDate(s)?.toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) || "";
    const recordWord = (n) => `${n} kayıt`;
    const HISTORY_KINDS = ["agent_created", "agent_duplicated", "module_created", "self_evolve"];

    function DotFactoryPage({ auth, openAuth }) {
      const { useRef } = React;
      const [catalog, setCatalog] = useState(null);
      const [state, setState] = useState(null);
      const [tab, setTab] = useState("sahne");
      const [selectedId, setSelectedId] = useState(null);
      const [surface, setSurface] = useState(null);
      const [draft, setDraft] = useState("");
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      const [customOpen, setCustomOpen] = useState(false);
      const [menuFor, setMenuFor] = useState(null);
      const [menuPos, setMenuPos] = useState(null);
      const [confirmDel, setConfirmDel] = useState(null);
      const [renaming, setRenaming] = useState(null); // { id, value }
      const [restoreAsk, setRestoreAsk] = useState(null); // { moduleId, version }
      const feedRef = useRef(null);

      const load = async (keepId, { keepSurface = false } = {}) => {
        try {
          const cat = await api("GET", "/api/dot-factory/catalog");
          setCatalog(cat);
          if (auth?.user) {
            const st = await api("GET", "/api/dot-factory/state");
            setState(st);
            const target = st.agents.find((a) => a.id === (keepId || selectedId)) || st.agents[0];
            if (target) {
              setSelectedId(target.id);
              if (!keepSurface) {
                const lastSurface = [...(target.turns || [])].reverse().find((t) => t.surface)?.surface || null;
                setSurface(lastSurface);
              }
            } else { setSelectedId(null); setSurface(null); }
          }
        } catch (e) { toast(e.message); }
      };

      useEffect(() => { load(); }, [auth?.user?.id]);

      const activeAgent = state?.agents?.find((a) => a.id === selectedId) || null;
      const turnCount = activeAgent?.turns?.length || 0;

      // Yeni mesajda konuşmayı en alta kaydır
      useEffect(() => {
        const el = feedRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      }, [selectedId, turnCount, busy]);

      // Menü: dışarı tıklayınca veya Esc ile kapanır
      useEffect(() => {
        if (!menuFor) return undefined;
        const onDown = (e) => { if (!e.target.closest?.(".df-agent-menu, .df-agent-more")) { setMenuFor(null); setConfirmDel(null); } };
        const onKey = (e) => { if (e.key === "Escape") { setMenuFor(null); setConfirmDel(null); } };
        const onMove = () => { setMenuFor(null); setConfirmDel(null); };
        document.addEventListener("pointerdown", onDown);
        document.addEventListener("keydown", onKey);
        // Açılışı izleyen kaydırma (düğmenin görünüme getirilmesi) menüyü kapatmasın
        const openedAt = Date.now();
        const onScroll = (e) => { if (Date.now() - openedAt > 350 && !e.target?.closest?.(".df-agent-menu")) onMove(); };
        window.addEventListener("resize", onMove);
        window.addEventListener("scroll", onScroll, true);
        return () => {
          document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey);
          window.removeEventListener("resize", onMove); window.removeEventListener("scroll", onScroll, true);
        };
      }, [menuFor]);

      const selectAgent = (a) => {
        setSelectedId(a.id);
        setSurface([...(a.turns || [])].reverse().find((t) => t.surface)?.surface || null);
      };

      const spawnFromBlueprint = async (bp) => {
        if (!auth?.user) { openAuth("Kendi Dot asistanını üretmek için giriş yap."); return; }
        setBusy(bp.id);
        try {
          const r = await api("POST", "/api/dot-factory/agents", { blueprintId: bp.id });
          toast(`${r.agent.name} hazır`);
          setTab("sahne");
          await load(r.agent.id);
        } catch (e) { toast(e.message); }
        finally { setBusy(""); }
      };

      const spawnCustom = async (e) => {
        e.preventDefault();
        if (!auth?.user) { openAuth("Giriş yapın."); return; }
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy("custom");
        try {
          const r = await api("POST", "/api/dot-factory/agents", f);
          setCustomOpen(false);
          setTab("sahne");
          toast(`${r.agent.name} hazır`);
          await load(r.agent.id);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const speak = async (msgText = null, channel = "text") => {
        const message = (msgText ?? draft).trim();
        if (!activeAgent || !message || busy === "speak") return;
        setBusy("speak");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${activeAgent.id}/speak`, { message, channel });
          setSurface(r.surface);
          if (msgText === null) setDraft("");
          await load(activeAgent.id, { keepSurface: true });
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const startVoice = () => {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { toast("Bu tarayıcıda ses girişi yok; yazarak devam edebilirsin."); return; }
        if (listening) { setListening(false); return; }
        const rec = new SR();
        rec.lang = "tr-TR";
        setListening(true);
        rec.onresult = (ev) => {
          const transcript = ev.results?.[0]?.[0]?.transcript || "";
          if (transcript) speak(transcript, "voice");
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
      };

      const decideApproval = async (aid, approve) => {
        try {
          await api("POST", `/api/dot-factory/approvals/${aid}/decide`, { approve });
          toast(approve ? "İşlem onaylandı" : "İşlem reddedildi");
          if (surface?.approvalId === aid) setSurface(null);
          await load(activeAgent?.id, { keepSurface: surface?.approvalId !== aid });
        } catch (ex) { toast(ex.message); }
      };

      const toggleRecordStatus = async (rec) => {
        try {
          const next = rec.status === "tamamlandi" ? "acik" : "tamamlandi";
          const r = await api("PATCH", `/api/dot-factory/records/${rec.id}`, { status: next });
          setSurface((prev) => prev ? { ...prev, kpis: r.module.kpis, records: r.module.records } : prev);
          await load(activeAgent?.id, { keepSurface: true });
        } catch (ex) { toast(ex.message); }
      };

      const patchAgent = async (agent, patch, okMsg) => {
        try {
          await api("PATCH", `/api/dot-factory/agents/${agent.id}`, patch);
          if (okMsg) toast(okMsg);
          await load(agent.id, { keepSurface: true });
        } catch (ex) { toast(ex.message); }
      };

      const togglePerm = (key) => {
        if (!activeAgent) return;
        patchAgent(activeAgent, { permissions: { ...activeAgent.permissions, [key]: !activeAgent.permissions[key] } }, "İzin güncellendi");
      };

      const saveRename = async () => {
        if (!renaming) return;
        const agent = state?.agents?.find((a) => a.id === renaming.id);
        const value = renaming.value.trim();
        setRenaming(null);
        if (!agent || !value || value === agent.name) return;
        await patchAgent(agent, { name: value }, "Dot adı güncellendi");
      };

      const duplicateAgent = async (agent) => {
        setMenuFor(null);
        setBusy("dup");
        try {
          const r = await api("POST", `/api/dot-factory/agents/${agent.id}/duplicate`);
          toast(`${r.agent.name} oluşturuldu`);
          await load(r.agent.id);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const deleteAgent = async (agent) => {
        setBusy("del");
        try {
          await api("DELETE", `/api/dot-factory/agents/${agent.id}`);
          toast(`${agent.name} silindi`);
          setMenuFor(null); setConfirmDel(null);
          const next = state.agents.find((a) => a.id !== agent.id);
          setSurface(null);
          await load(next?.id);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const restoreVersion = async (m, version) => {
        setBusy("restore");
        try {
          const r = await api("POST", `/api/dot-factory/modules/${m.id}/restore`, { version });
          toast(`${m.title}: v${version} yapısına dönüldü (yeni sürüm v${r.module.version})`);
          setRestoreAsk(null);
          await load(activeAgent.id, { keepSurface: true });
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const connectMail = async () => {
        try {
          const r = await api("POST", "/api/admin/dot/mail/gmail/authorize", {});
          if (r?.url) location.assign(r.url);
        } catch (ex) { toast(ex.message); }
      };

      const showHistory = (agent) => {
        setMenuFor(null);
        selectAgent(agent);
        setSurface({ kind: "history", agentId: agent.id, title: `${agent.name} · Sürüm geçmişi` });
      };

      const openModule = (m) => setSurface({ kind: "module", moduleId: m.id, title: m.title, version: m.version, kpis: m.kpis, fields: m.fields, records: m.records });

      // ---- türetilmiş veriler ----
      const agents = state?.agents || [];
      const nameCount = agents.reduce((acc, a) => { acc[a.name] = (acc[a.name] || 0) + 1; return acc; }, {});
      // Aynı adlı Dot'lar oluşturulma sırasına göre numaralanır: "Yönetici & E-Posta Dot · 2"
      const nameOrder = {};
      [...agents].sort((x, y) => String(x.created).localeCompare(String(y.created)) || String(x.id).localeCompare(String(y.id)))
        .forEach((a) => { if (nameCount[a.name] > 1) nameOrder[a.id] = Object.keys(nameOrder).filter((id) => agents.find((g) => g.id === id)?.name === a.name).length + 1; });
      const blueprint = (catalog?.blueprints || []).find((b) => b.category === activeAgent?.category) || null;
      const examples = blueprint?.voiceExamples || ["12.500 TL gider kaydet", "Yeni müşteri ekle", "Durumu ölç ve özetle"];
      const hasMailModule = !!activeAgent?.modules?.some((m) => m.kind === "mail");
      const quickActions = [
        ...(hasMailModule ? [["Mailleri özetle", "Bugünkü mailleri özetle", "mail"]] : []),
        ["KPI ölç", "Durumu ölç ve KPI özetini ekrana getir", "chart"],
        ["Modülü büyüt", "Modülü geliştir: öncelik ve termin tarihi alanı ekle", "layers"],
        ...examples.slice(0, 2).map((ex) => [ex, ex, "sparkles"]),
      ];
      const agentAudits = (state?.audits || []).filter((x) => x.agent_id === activeAgent?.id);
      const currentModuleId = surface?.moduleId || (!surface || surface.kind === "welcome" ? activeAgent?.modules?.[0]?.id : null);
      const shownRecords = surface?.records || (currentModuleId ? activeAgent?.modules?.find((m) => m.id === currentModuleId)?.records : null) || null;
      const pendingTotal = state?.summary?.pendingApprovals || 0;

      const surfaceBody = () => {
        if (!activeAgent) return null;
        if (surface?.kind === "approval") {
          return html`<div class="df-guard-box" role="alert">
            <b><${Icon} n="shield" s=${15}/> Onayın gerekiyor</b>
            <div>${surface.summary}</div>
            <div class="fs-actions">
              <button type="button" class="fs-btn success sm" onClick=${() => decideApproval(surface.approvalId, true)}>Onayla</button>
              <button type="button" class="fs-btn sm" onClick=${() => decideApproval(surface.approvalId, false)}>Reddet</button>
            </div>
          </div>`;
        }
        if (surface?.kind === "history") {
          const rows = agentAudits.filter((x) => HISTORY_KINDS.includes(x.kind));
          return html`<div class="df-rec-list">
            <p class="df-note">Dot sürümü: v${activeAgent.version}. Her yeni modül ve alan sürümü bir artırır. Bir modülü eski yapısına döndürdüğünde kayıtların silinmez; dönüş yeni bir sürüm olarak eklenir.</p>
            ${activeAgent.modules.map((m) => html`<div key=${m.id} class="df-ver">
              <b>${m.title} <span class="df-muted">· şu an v${m.version}</span></b>
              ${(m.versions || []).length ? (m.versions || []).map((v) => html`<div key=${v.version} class="df-ver-row">
                <span class="fs-badge">v${v.version}</span>
                <span class="df-ver-main"><span>${v.note || "Sürüm"}</span><small class="df-muted">${v.fields.length} alan${v.fields.length ? ": " + v.fields.slice(0, 4).join(", ") + (v.fields.length > 4 ? "…" : "") : ""} · ${ago(v.created)}</small></span>
                ${v.version < m.version && (restoreAsk?.moduleId === m.id && restoreAsk.version === v.version
                  ? html`<span class="df-ver-ask" role="alertdialog" aria-label=${`v${v.version} sürümüne dönmeyi onayla`}>
                      <small>Alanlar v${v.version}'deki gibi olur, kayıtlar kalır.</small>
                      <button type="button" class="fs-btn primary sm" disabled=${busy === "restore"} onClick=${() => restoreVersion(m, v.version)}>Dön</button>
                      <button type="button" class="fs-btn sm" onClick=${() => setRestoreAsk(null)}>Vazgeç</button>
                    </span>`
                  : html`<button type="button" class="fs-btn sm" aria-label=${`${m.title} modülünü v${v.version} sürümüne döndür`} onClick=${() => setRestoreAsk({ moduleId: m.id, version: v.version })}><${Icon} n="undo" s=${14}/> Bu sürüme dön</button>`)}
              </div>`) : html`<small class="df-muted">Bu modül için kayıtlı sürüm yok; geçmiş bundan sonraki değişikliklerde tutulur.</small>`}
            </div>`)}
            <b class="df-sm">Etkinlik</b>
            ${rows.length ? rows.map((au) => html`<div key=${au.id} class="df-rec-item">
              <span>${au.summary}</span><small class="df-muted">${ago(au.created)}</small>
            </div>`) : html`<p class="df-muted">Bu Dot için kayıtlı sürüm değişikliği yok.</p>`}
          </div>`;
        }
        if (surface?.kind === "mail_summary") {
          return html`<div class="df-rec-list">
            ${surface.items.length ? surface.items.map((it, idx) => html`<div key=${idx} class="df-rec-item">
              <div><b>${it.subject}</b><div class="df-muted df-sm">${it.from} · ${it.summary}</div></div>
              <span class=${"fs-badge " + (it.priority === "Acil" ? "warn" : "info")}>${it.priority}</span>
            </div>`) : surface.redacted
              ? html`<div class="df-empty"><p>E-postaların gizli kalsın diye bu özetin içeriği konuşma geçmişinde saklanmaz.</p>
                  <div class="df-chip-row wrap"><button type="button" class="df-chip" disabled=${busy === "speak"} onClick=${() => speak("Bugünkü mailleri özetle")}>Yeniden özetle</button></div></div>`
              : html`<p class="df-muted">Özetlenecek e-posta yok.</p>`}
            ${surface.source === "inbox" && surface.items.length > 0 && html`<p class="df-note">Bağlı posta kutundan okundu. Dot yanıt göndermez; gönderim her zaman onayına gelir.</p>`}
          </div>`;
        }
        if (surface?.kind === "kpi_overview") {
          return html`<div class="df-rec-list">
            ${(surface.modules || []).map((m) => html`<button type="button" key=${m.id} class="df-rec-item df-rec-btn" onClick=${() => { const mod = activeAgent.modules.find((x) => x.id === m.id); if (mod) openModule(mod); }}>
              <span><b>${m.title}</b><span class="df-muted df-sm"> · ${recordWord(m.recordCount)}, ${m.openCount} açık</span></span>
              <${Icon} n="chevRight" s=${15}/>
            </button>`)}
          </div>`;
        }
        if (shownRecords && shownRecords.length) {
          return html`<div class="df-rec-list">
            ${shownRecords.map((r) => html`<div key=${r.id} class=${"df-rec-item" + (surface?.highlightId === r.id ? " hl" : "")}>
              <div>
                <b>${r.title}</b>
                <div class="df-muted df-sm">${ago(r.created)}${r.amountKurus ? " · " + tl(r.amountKurus) : ""}</div>
              </div>
              <button type="button" class=${"fs-btn sm " + (r.status === "tamamlandi" ? "success" : "")} aria-pressed=${r.status === "tamamlandi"} onClick=${() => toggleRecordStatus(r)}>
                ${r.status === "tamamlandi" ? html`<${Icon} n="check" s=${14}/> Tamamlandı` : "Tamamla"}
              </button>
            </div>`)}
          </div>`;
        }
        return html`<div class="df-empty">
          <p>Bu modülde henüz kayıt yok. Aşağıdakilerden birine dokun ya da kendi cümleni yaz.</p>
          <div class="df-chip-row wrap">
            ${examples.map((ex) => html`<button type="button" key=${ex} class="df-chip" disabled=${busy === "speak" || !activeAgent.active} onClick=${() => speak(ex)}>${ex}</button>`)}
          </div>
        </div>`;
      };

      const mailStatus = () => {
        if (!hasMailModule) return null;
        const m = state?.mail;
        if (m?.available && m.accounts?.length) {
          return html`<span class="fs-badge ok" title=${m.accounts.map((x) => x.email).join(", ")}><${Icon} n="mail" s=${12}/> ${m.accounts[0].email}${m.accounts.length > 1 ? ` +${m.accounts.length - 1}` : ""}</span>`;
        }
        if (m?.available) {
          return html`<button type="button" class="df-link-btn" onClick=${connectMail}><${Icon} n="plug" s=${13}/> E-posta bağla</button>`;
        }
        return html`<span class="fs-badge" aria-label="E-posta bağlı değil" title="E-posta hesabı bağlama şu an yalnız yönetici hesabında açık. Dot, kaydettiğin e-posta notlarını özetler.">
          <${Icon} n="mail" s=${12}/> <span class="df-badge-text">E-posta bağlı değil</span>
        </span>`;
      };

      const agentCard = (a) => {
        const records = a.modules.reduce((s, m) => s + (m.recordCount || 0), 0);
        const pending = a.pendingApprovals?.length || 0;
        const isOn = a.id === selectedId;
        const dupSuffix = nameOrder[a.id] ? ` · ${nameOrder[a.id]}` : "";
        return html`<div key=${a.id} class=${"df-agent" + (isOn ? " on" : "") + (a.active ? "" : " off")}>
          ${renaming?.id === a.id
            ? html`<form class="df-rename" onSubmit=${(e) => { e.preventDefault(); saveRename(); }}>
                <input class="fs-input" aria-label="Dot adı" value=${renaming.value} autoFocus
                  onInput=${(e) => setRenaming({ id: a.id, value: e.target.value })}
                  onKeyDown=${(e) => { if (e.key === "Escape") setRenaming(null); }} onBlur=${saveRename}/>
              </form>`
            : html`<button type="button" class="df-agent-main" aria-current=${isOn ? "true" : undefined} title=${`${a.name} · ${shortDate(a.created)} tarihinde oluşturuldu · sürüm ${a.version}`} onClick=${() => selectAgent(a)}>
                <span class="df-agent-name">
                  <span class=${"df-status " + (a.active ? "on" : "")} aria-hidden="true"></span>
                  <span class="df-ellipsis">${a.name}${dupSuffix}</span>
                </span>
                <small class="df-agent-meta">${a.modules.length} modül · ${recordWord(records)} · ${a.active ? ago(a.updated) : "Pasif"}</small>
                ${pending > 0 && html`<span class="fs-badge warn df-agent-pending">${pending} onay bekliyor</span>`}
              </button>`}
          <button type="button" class="df-agent-more" aria-label=${`${a.name} seçenekleri`} aria-haspopup="menu" aria-expanded=${menuFor === a.id}
            onClick=${(e) => {
              setConfirmDel(null);
              if (menuFor === a.id) { setMenuFor(null); return; }
              // Menü sabit konumda açılır; yatay kaydırılan şeritte kesilmez
              const r = e.currentTarget.getBoundingClientRect();
              const w = Math.min(280, window.innerWidth - 16);
              setMenuPos({ top: Math.min(r.bottom + 4, window.innerHeight - 260), left: Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8)), width: w });
              setMenuFor(a.id);
            }}>
            <${Icon} n="more" s=${16}/>
          </button>
          ${menuFor === a.id && html`<div class="df-agent-menu" role="menu" aria-label=${`${a.name} seçenekleri`} style=${menuPos ? { top: menuPos.top + "px", left: menuPos.left + "px", width: menuPos.width + "px" } : undefined}>
            ${confirmDel === a.id ? html`<div class="df-confirm" role="alertdialog" aria-label="Silmeyi onayla">
                <b>${a.name} silinsin mi?</b>
                <p>${a.modules.length} modül ve ${recordWord(records)} kalıcı olarak silinir. Bu geri alınamaz.</p>
                <div class="fs-actions">
                  <button type="button" class="fs-btn danger sm" disabled=${busy === "del"} onClick=${() => deleteAgent(a)}>Kalıcı olarak sil</button>
                  <button type="button" class="fs-btn sm" onClick=${() => setConfirmDel(null)}>Vazgeç</button>
                </div>
              </div>`
            : html`
              <button type="button" role="menuitem" onClick=${() => { setMenuFor(null); setRenaming({ id: a.id, value: a.name }); }}><${Icon} n="edit" s=${15}/> Yeniden adlandır</button>
              <button type="button" role="menuitem" onClick=${() => { setMenuFor(null); patchAgent(a, { active: !a.active }, a.active ? "Dot duraklatıldı" : "Dot etkin"); }}><${Icon} n=${a.active ? "pause" : "play"} s=${15}/> ${a.active ? "Duraklat" : "Etkinleştir"}</button>
              <button type="button" role="menuitem" disabled=${busy === "dup"} onClick=${() => duplicateAgent(a)}><${Icon} n="copy" s=${15}/> Kopyala</button>
              <button type="button" role="menuitem" onClick=${() => showHistory(a)}><${Icon} n="history" s=${15}/> Sürüm geçmişi (v${a.version})</button>
              <button type="button" role="menuitem" class="danger" onClick=${() => setConfirmDel(a.id)}><${Icon} n="trash" s=${15}/> Sil</button>
            `}
          </div>`}
        </div>`;
      };

      const hasAgents = !!(auth?.user && agents.length);

      return html`<section class="df-wrap" aria-label="Dot Fabrikası">
        ${hasAgents ? html`<header class="df-head">
          <div>
            <h1>Dot Fabrikası</h1>
            <p>Dot’una yaz ya da konuş; kayıtlar ve özetler yandaki ekrana gelir.</p>
          </div>
          <div class="fs-actions">
            <button type="button" class="fs-btn sm" onClick=${() => go("ekosistem")}><${Icon} n="globe" s=${14}/> Nasıl çalışır</button>
            <button type="button" class="fs-btn primary sm" onClick=${() => setCustomOpen((v) => !v)} aria-expanded=${customOpen}><${Icon} n="plus" s=${14}/> Yeni Dot</button>
          </div>
        </header>` : html`<header class="df-hero">
          <div>
            <span class="fs-badge info">Zero-UI · Konuşarak yönetilen asistanlar</span>
            <h1>Kendi Dot asistanını üret, konuşarak yönet</h1>
            <p>Menüye ihtiyaç yok: telefonda veya ekranda konuş. Dot arka planda modülünü kurar, e-postaları özetler, kayıtları ölçer ve riskli işlerde senden onay ister.</p>
            <div class="fs-actions">
              <button type="button" class="fs-btn primary" onClick=${() => setCustomOpen((v) => !v)}><${Icon} n="plus" s=${15}/> Yeni Dot üret</button>
              <button type="button" class="fs-btn" onClick=${() => setTab("rehber")}><${Icon} n="bookOpen" s=${15}/> Şablonlar</button>
              <button type="button" class="fs-btn" onClick=${() => go("ekosistem")}><${Icon} n="globe" s=${15}/> Nasıl çalışır</button>
            </div>
          </div>
          <img class="df-hero-img" src="brand/ecosystem/dot-ecosystem-hero.jpg" alt="Gitmapp Dot ekosistemi"/>
        </header>`}

        ${customOpen && html`<form class="fs-panel" onSubmit=${spawnCustom}>
          <b>Yeni Dot tasarla</b>
          <div class="fs-grid2">
            <div class="fs-field"><label for="df-name">Dot adı *</label><input id="df-name" class="fs-input" name="name" required placeholder="Örn. Finans ve mail asistanım"/></div>
            <div class="fs-field"><label for="df-role">Görevi</label><input id="df-role" class="fs-input" name="roleTitle" placeholder="Örn. Günlük ERP ve CRM asistanı"/></div>
            <div class="fs-field"><label for="df-cat">Uzmanlık</label><select id="df-cat" class="fs-select" name="category">
              <option value="yonetici">Yönetici ve e-posta</option>
              <option value="crm">CRM ve müşteri</option>
              <option value="erp">ERP, finans ve stok</option>
              <option value="saha">Saha satış ve demo</option>
              <option value="kisisel">Kişisel asistan ve ölçüm</option>
              <option value="ozel">Özel modül</option>
            </select></div>
            <div class="fs-field"><label for="df-acc">Vurgu rengi</label><input id="df-acc" class="fs-input" type="color" name="accent" defaultValue="#2563eb"/></div>
          </div>
          <div class="fs-field"><label for="df-per">Nasıl davransın, neleri yönetsin?</label><textarea id="df-per" class="fs-textarea" name="persona" placeholder="Örn. Gelen mailleri özetlesin, satış fırsatlarını kaydetsin, haftalık nakit akışını ölçsün…"></textarea></div>
          <div class="fs-actions">
            <button type="submit" class="fs-btn primary" disabled=${busy === "custom"}>Dot’u üret</button>
            <button type="button" class="fs-btn" onClick=${() => setCustomOpen(false)}>Vazgeç</button>
          </div>
        </form>`}

        <nav class="df-tabs" role="tablist" aria-label="Dot Fabrikası görünümleri">
          ${[
            ["sahne", "Sahne", agents.length || null, ""],
            ["rehber", "Şablonlar", catalog?.blueprints?.length || null, ""],
            ["guvenlik", "Güvenlik", pendingTotal || null, "warn"],
          ].map(([k, l, n, tone]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"df-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>
            ${l}${n ? html`<span class=${"df-count " + tone} aria-label=${tone ? `${n} onay bekliyor` : `${n}`}>${n}</span>` : null}
          </button>`)}
        </nav>

        ${tab === "sahne" && html`
          ${!auth?.user ? html`<div class="fs-panel df-center">
            <h2>Dot üretmek için giriş yap</h2>
            <p class="df-muted">Dot’ların, modüllerin ve kayıtların yalnız senin hesabında saklanır.</p>
            <div><button type="button" class="fs-btn primary" onClick=${() => openAuth("Dot Fabrikası için giriş yapın.")}>Giriş yap</button></div>
          </div>` : !agents.length ? html`<div class="fs-panel">
            <b>İlk Dot’unu tek dokunuşla üret</b>
            <p class="df-muted" style=${{ margin: 0 }}>Hazır bir şablon seç; Dot modülleriyle birlikte saniyeler içinde hazır olur.</p>
            <div class="df-grid3">
              ${(catalog?.blueprints || []).map((bp) => html`<article key=${bp.id} class="df-card">
                <div class="df-card-top">
                  <h3>${bp.name}</h3>
                  <span class="fs-badge info">${bp.starterModules.length} modül</span>
                </div>
                <p>${bp.summary}</p>
                <button type="button" class="fs-btn primary sm" disabled=${busy === bp.id} onClick=${() => spawnFromBlueprint(bp)}>Bu Dot’u üret</button>
              </article>`)}
            </div>
          </div>` : html`<div class="df-stage">
            <aside class="df-list" aria-label="Dot’larım">
              <div class="df-list-head">
                <b>Dot’larım</b>
                <button type="button" class="df-icon-btn" aria-label="Şablondan yeni Dot" title="Şablondan yeni Dot" onClick=${() => setTab("rehber")}><${Icon} n="plus" s=${16}/></button>
              </div>
              <div class="df-agent-list">${agents.map(agentCard)}</div>
            </aside>

            <section class="df-chat" aria-label="Dot ile konuşma">
              <header class="df-chat-head">
                <span class=${"df-orb" + (listening ? " is-live" : "")} style=${{ background: activeAgent?.accent || "#2563eb" }} aria-hidden="true"><${Icon} n=${listening ? "mic" : "sparkles"} s=${17}/></span>
                <div class="df-chat-title">
                  <b class="df-ellipsis">${activeAgent?.name}</b>
                  <small class="df-ellipsis">${activeAgent?.roleTitle}</small>
                </div>
                ${mailStatus()}
              </header>

              ${(activeAgent?.pendingApprovals || []).map((ap) => html`<div key=${ap.id} class="df-guard-inline" role="alert">
                <span><${Icon} n="shield" s=${14}/> ${ap.summary}</span>
                <span class="fs-actions">
                  <button type="button" class="fs-btn success sm" onClick=${() => decideApproval(ap.id, true)}>Onayla</button>
                  <button type="button" class="fs-btn sm" onClick=${() => decideApproval(ap.id, false)}>Reddet</button>
                </span>
              </div>`)}

              <div class="df-feed" role="log" aria-live="polite" aria-label="Dot konuşması" ref=${feedRef}>
                ${(activeAgent?.turns || []).map((t) => html`<div key=${t.id} class=${"df-msg " + (t.role === "dot" ? "is-dot" : "is-me")}>
                  <small>${t.role === "dot" ? activeAgent.name : (t.channel === "voice" ? "Sen · sesli" : "Sen")}</small>
                  <div>${t.text}</div>
                </div>`)}
                ${busy === "speak" && html`<div class="df-msg is-dot df-typing" aria-label="Dot yanıtlıyor"><span></span><span></span><span></span></div>`}
              </div>

              ${activeAgent && !activeAgent.active ? html`<div class="df-paused">
                <span>Bu Dot duraklatıldı; komut almıyor.</span>
                <button type="button" class="fs-btn sm" onClick=${() => patchAgent(activeAgent, { active: true }, "Dot etkin")}><${Icon} n="play" s=${14}/> Etkinleştir</button>
              </div>` : html`
                <div class="df-chip-row" role="group" aria-label="Hızlı komutlar">
                  ${quickActions.map(([label, cmd, ic]) => html`<button type="button" key=${label} class="df-chip" disabled=${busy === "speak"} onClick=${() => speak(cmd)}><${Icon} n=${ic} s=${13}/> ${label}</button>`)}
                </div>
                <form class=${"df-composer" + (listening ? " is-live" : "")} onSubmit=${(e) => { e.preventDefault(); speak(); }}>
                  <textarea aria-label="Dot’a komut yaz" rows=${Math.min(5, Math.max(1, draft.split("\n").length))} value=${draft}
                    onInput=${(e) => setDraft(e.target.value)}
                    onKeyDown=${(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); speak(); } }}
                    placeholder=${listening ? "Dinliyorum…" : "Yaz ya da konuş: “18.500 TL gider kaydet”, “Stok modülü kur”"}></textarea>
                  <div class="df-composer-actions">
                    <button type="button" class=${"df-icon-btn" + (listening ? " live" : "")} aria-label=${listening ? "Dinlemeyi durdur" : "Sesli konuş"} aria-pressed=${listening} onClick=${startVoice}><${Icon} n="mic" s=${17}/></button>
                    <button type="submit" class="df-send" aria-label="Gönder" disabled=${busy === "speak" || !draft.trim()}><${Icon} n="arrowUp" s=${17}/></button>
                  </div>
                </form>
                <p class="df-note">Dot işlemleri kredi harcamaz. Para, dışarıya mesaj ve silme işleri önce onayına gelir.</p>
              `}
            </section>

            <section class="df-surface" aria-label="Canlı ekran">
              <div class="df-surface-head">
                <div class="df-surface-title">
                  <small class="df-muted">Canlı ekran</small>
                  <h3>${surface?.title || activeAgent?.modules?.find((m) => m.id === currentModuleId)?.title || "Çalışma yüzeyi"}</h3>
                </div>
                ${surface?.version && html`<span class="fs-badge info">v${surface.version}</span>`}
              </div>

              ${activeAgent?.modules?.length > 0 && html`<div class="df-mod-tabs" role="tablist" aria-label="Modüller">
                ${activeAgent.modules.map((m) => html`<button type="button" role="tab" key=${m.id} aria-selected=${currentModuleId === m.id} class=${"df-mod-tab" + (currentModuleId === m.id ? " on" : "")} onClick=${() => openModule(m)}>
                  <span class="df-ellipsis">${m.title}</span><small>${recordWord(m.recordCount)}</small>
                </button>`)}
              </div>`}

              ${surface?.kpis?.length > 0 && surface.kind !== "approval" && html`<div class="df-kpis">
                ${surface.kpis.map((k, i) => html`<div key=${i} class="df-kpi"><small>${k.label}</small><strong>${k.value}</strong></div>`)}
              </div>`}

              ${surfaceBody()}

              <details class="df-activity">
                <summary>Son etkinlik ${agentAudits.length ? html`<span class="df-muted">(${agentAudits.length})</span>` : null}</summary>
                <div class="df-rec-list">
                  ${agentAudits.slice(0, 8).map((au) => html`<div key=${au.id} class="df-rec-item"><span>${au.summary}</span><small class="df-muted">${ago(au.created)}</small></div>`)}
                  ${!agentAudits.length && html`<p class="df-muted df-sm">Henüz etkinlik yok.</p>`}
                </div>
                <button type="button" class="df-link-btn" onClick=${() => go("otomasyon")}><${Icon} n="automation" s=${13}/> Bir komutu düzenli çalıştır (Otomasyonlar)</button>
              </details>
            </section>
          </div>`}
        `}

        ${tab === "rehber" && html`<div class="df-col">
          <div class="fs-panel">
            <b>Dot üç adımda kurulur</b>
            <div class="df-grid3">
              <div class="df-card"><b>1. Dot üret</b><p>Yönetici, CRM, ERP veya saha için tek dokunuşla ayrı bir Dot oluştur. Her Dot’un kendi hafızası ve izinleri vardır.</p></div>
              <div class="df-card"><b>2. Konuşarak yönet</b><p>“Mailleri özetle”, “35.000 TL fırsat kaydet” veya “Stok modülü kur” de. Yalnız ihtiyacın olan kart ekrana gelir.</p></div>
              <div class="df-card"><b>3. Modülü büyüt</b><p>“Bu modüle vade tarihi alanı ekle” de. Dot kayıtlarını koruyarak modülü v2, v3 diye büyütür.</p></div>
            </div>
          </div>

          <div class="df-grid3">
            ${(catalog?.blueprints || []).map((bp) => html`<article key=${bp.id} class="df-card">
              <div class="df-card-top">
                <h3>${bp.name}</h3>
                <span class="fs-badge">${bp.starterModules.length} modül</span>
              </div>
              <p>${bp.summary}</p>
              <div class="df-examples">
                <small class="df-muted"><b>Örnek komutlar</b></small>
                ${bp.voiceExamples.map((ex, i) => html`<div key=${i} class="df-ex-pill">“${ex}”</div>`)}
              </div>
              <button type="button" class="fs-btn primary sm" disabled=${busy === bp.id} onClick=${() => spawnFromBlueprint(bp)}>Bu Dot’u üret</button>
            </article>`)}
          </div>
        </div>`}

        ${tab === "guvenlik" && html`<div class="fs-grid2 df-sec">
          <div class="fs-panel">
            <b>İzinler ${activeAgent ? html`<span class="df-muted">· ${activeAgent.name}</span>` : ""}</b>
            ${activeAgent ? html`
              ${[
                ["read_records", "Kayıtları okuma ve özetleme", false],
                ["write_records", "Konuşarak kayıt ekleme", false],
                ["create_modules", "Yeni modül kurma", false],
                ["evolve_schema", "Modülü kayıpsız büyütme", false],
                ["summarize_mail", "E-posta özetleme", false],
                ["require_approval_external", "Dışarıya e-posta / mesaj → onay şart", true],
                ["require_approval_money", "Para / ödeme / havale → onay şart", true],
                ["require_approval_archive", "Silme / arşiv → onay şart", true],
              ].map(([k, label, locked]) => html`<div key=${k} class="df-toggle-row">
                <span>${label}</span>
                ${locked
                  ? html`<span class="fs-badge ok"><${Icon} n="lock" s=${12}/> Her zaman açık</span>`
                  : html`<button type="button" role="switch" aria-checked=${!!activeAgent.permissions[k]} aria-label=${label} class=${"df-switch" + (activeAgent.permissions[k] ? " on" : "")} onClick=${() => togglePerm(k)}><span></span></button>`}
              </div>`)}
            ` : html`<p class="df-muted">İzinleri görmek için önce bir Dot üret.</p>`}
          </div>

          <div class="fs-panel">
            <b>Onay bekleyenler ve denetim izi</b>
            ${(state?.approvals || []).length ? (state.approvals).map((ap) => html`<div key=${ap.id} class="df-guard-box">
              <b>${ap.agentName}</b>
              <div>${ap.summary}</div>
              <div class="fs-actions">
                <button type="button" class="fs-btn success sm" onClick=${() => decideApproval(ap.id, true)}>Onayla</button>
                <button type="button" class="fs-btn sm" onClick=${() => decideApproval(ap.id, false)}>Reddet</button>
              </div>
            </div>`) : html`<p class="df-muted df-sm">Onay bekleyen işlem yok.</p>`}
            <div class="df-rec-list">
              ${(state?.audits || []).map((au) => html`<div key=${au.id} class="df-rec-item">
                <span>${au.summary}</span><small class="df-muted">${ago(au.created)}</small>
              </div>`)}
            </div>
          </div>
        </div>`}
      </section>`;
    }

    // ==================== 2) KURUMSAL EKOSİSTEM & MİMARİ VİTRİNİ (#ekosistem) ====================
    function EcosystemShowcasePage({ go: nav }) {
      const [sim, setSim] = useState("mail");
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

      return html`<section class="df-wrap" aria-label="Gitmapp Global Kurumsal Ekosistem">
        <header class="df-hero">
          <div>
            <span class="fs-badge ok">Global AI Operating System · TR / EN Kurumsal Site Hazır</span>
            <h1>Gitmapp Dot Ekosistemi: Konuşarak Yaşayan İşletim Sistemi</h1>
            <p>Kendi kendine modül kuran, kendini veri kayıpsız büyüten kişisel/kurumsal Dot asistanları + 10 kişilik iPad Saha Satış, Canlı Demo, Ön Ödeme ve Yerinde QR Fatura altyapısı tek çatıda.</p>
            <div class="fs-actions">
              <a class="fs-btn primary" href="kurumsal/index.html" target="_blank" rel="noopener noreferrer"><${Icon} n="globe" s=${15}/> Global Kurumsal Siteyi Aç (TR/EN) ↗</a>
              <button type="button" class="fs-btn success" onClick=${() => nav("dot-fabrika")}><${Icon} n="sparkles" s=${15}/> Dot Fabrikasını Dene</button>
              <button type="button" class="fs-btn" onClick=${() => nav("saha")}><${Icon} n="briefcase" s=${15}/> Saha iPad Stüdyosu</button>
            </div>
          </div>
          <img class="df-hero-img" src="brand/ecosystem/field-ipad-flow.jpg" alt="Gitmapp Saha iPad ve Merkez Senkron Akışı"/>
        </header>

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
            <div class="df-arch-layer"><b>1. Ses & Zero-UI Katmanı</b><span>WebRTC Realtime / Web Speech Türkçe sesli giriş + bağlama göre anında beliren KPI, tablo, mail özeti ve QR kartları.</span></div>
            <div class="df-arch-layer"><b>2. Dot Orkestratör & Öz-Evrim</b><span>Çoklu model yedekleme (failover), konuşmayla yeni modül şeması üretme ve veri kayıpsız additive sürüm yükseltme (v1 → v2 → v3).</span></div>
            <div class="df-arch-layer"><b>3. Güvenlik & Onay Kalkanı</b><span>Rol ve hesap izolasyonu, pasif etmede anlık oturum düşürme, para/ödeme/dış mesaj/yayın için zorunlu İnsan Onayı ve PII maskeli denetim izi.</span></div>
            <div class="df-arch-layer"><b>4. Saha & Ticari Çekirdek</b><span>Sıfır dış bağımlılıklı ISO/IEC 18004 QR SVG üretici, Stripe + FAST/Havale iki aşamalı tahsilat, sıralı UBL-TR hazır faturalandırma ve Sipariş/Portföy senkronu.</span></div>
          </div>
        </section>
      </section>`;
    }

    return { DotFactoryPage, EcosystemShowcasePage };
  };
})();
