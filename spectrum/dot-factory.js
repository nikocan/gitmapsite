(function () {
  "use strict";

  const tl = (k) => ((Number(k) || 0) / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";

  window.GitmappDotFactory = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect } = React;

    // ==================== 1) DOT FABRİKASI (#dot-fabrika) ====================
    function DotFactoryPage({ auth, openAuth }) {
      const [catalog, setCatalog] = useState(null);
      const [state, setState] = useState(null);
      const [tab, setTab] = useState("sahne");
      const [selectedId, setSelectedId] = useState(null);
      const [surface, setSurface] = useState(null);
      const [draft, setDraft] = useState("");
      const [listening, setListening] = useState(false);
      const [busy, setBusy] = useState("");
      const [customOpen, setCustomOpen] = useState(false);
      const [voiceReplyOn, setVoiceReplyOn] = useState(true);

      const load = async (keepId) => {
        try {
          const cat = await api("GET", "/api/dot-factory/catalog");
          setCatalog(cat);
          if (auth?.user) {
            const st = await api("GET", "/api/dot-factory/state");
            setState(st);
            const target = st.agents.find((a) => a.id === (keepId || selectedId)) || st.agents[0];
            if (target) {
              setSelectedId(target.id);
              const lastSurface = [...(target.turns || [])].reverse().find((t) => t.surface)?.surface || null;
              if (lastSurface) setSurface(lastSurface);
            }
          }
        } catch (e) { toast(e.message); }
      };

      useEffect(() => { load(); }, [auth?.user?.id]);

      const activeAgent = state?.agents?.find((a) => a.id === selectedId) || null;

      const spawnFromBlueprint = async (bp) => {
        if (!auth?.user) { openAuth("Kendi Dot asistanını üretmek için giriş yap."); return; }
        setBusy(bp.id);
        try {
          const r = await api("POST", "/api/dot-factory/agents", { blueprintId: bp.id });
          toast(`${r.agent.name} üretildi ve hazır`);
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
          toast(`${r.agent.name} üretildi`);
          await load(r.agent.id);
        } catch (ex) { toast(ex.message); }
        finally { setBusy(""); }
      };

      const speak = async (msgText = null, channel = "text") => {
        const message = (msgText ?? draft).trim();
        if (!activeAgent || !message) return;
        setBusy("speak");
        window.GitmappDotAudio?.unlock?.();
        window.GitmappDotAudio?.startThinking?.();
        try {
          const r = await api("POST", `/api/dot-factory/agents/${activeAgent.id}/speak`, { message, channel });
          setSurface(r.surface);
          if (msgText === null) setDraft("");
          window.GitmappDotAudio?.stopThinking?.();
          if (r.reply && (channel === "voice" || voiceReplyOn)) {
            window.GitmappDotAudio?.speak?.(r.reply, { force: channel === "voice" });
          }
          await load(activeAgent.id);
        } catch (ex) {
          window.GitmappDotAudio?.stopThinking?.();
          toast(ex.message);
        }
        finally { setBusy(""); }
      };

      const startVoice = () => {
        if (listening) { setListening(false); return; }
        const rec = window.GitmappDotAudio?.createRecognizer?.({
          lang: "tr-TR",
          onState: (on) => setListening(!!on),
          onFinal: (transcript) => { if (transcript) speak(transcript, "voice"); },
          onError: (msg) => { setListening(false); if (msg) toast(msg); }
        });
        if (rec?.supported) {
          rec.start();
          return;
        }
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { toast("Bu tarayıcıda ses girişi yok; yazarak devam edebilirsin."); return; }
        const rawRec = new SR();
        rawRec.lang = "tr-TR";
        setListening(true);
        rawRec.onresult = (ev) => {
          const transcript = ev.results?.[0]?.[0]?.transcript || "";
          if (transcript) speak(transcript, "voice");
        };
        rawRec.onerror = () => setListening(false);
        rawRec.onend = () => setListening(false);
        rawRec.start();
      };

      const decideApproval = async (aid, approve) => {
        try {
          await api("POST", `/api/dot-factory/approvals/${aid}/decide`, { approve });
          toast(approve ? "İşlem onaylandı" : "İşlem reddedildi");
          await load(activeAgent?.id);
        } catch (ex) { toast(ex.message); }
      };

      const toggleRecordStatus = async (rec) => {
        try {
          const next = rec.status === "tamamlandi" ? "acik" : "tamamlandi";
          const r = await api("PATCH", `/api/dot-factory/records/${rec.id}`, { status: next });
          setSurface((prev) => prev ? { ...prev, kpis: r.module.kpis, records: r.module.records } : prev);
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

      return html`<section class="df-wrap" aria-label="Dot Fabrikası">
        <header class="df-hero">
          <div>
            <span class="fs-badge info">Zero-UI · Kendini Geliştiren Yapay Zekâ Ekosistemi</span>
            <h1>Kendi Dot Asistanlarını Üret, Konuşarak ERP/CRM Modüllerini Yaşa</h1>
            <p>Tasarım ya da karmaşık menüler olmadan telefonda veya ekranda konuş: Dot arka planda veritabanını kursun, e-postaları özetlesin, kayıtları ölçsün, istediğinde kendi modülünü büyütsün ve riskli işlerde senden onay istesin.</p>
            <div class="fs-actions">
              <button type="button" class="fs-btn primary" onClick=${() => setCustomOpen((v) => !v)}><${Icon} n="plus" s=${15}/> Yeni Özel Dot Üret</button>
              <button type="button" class="fs-btn" onClick=${() => setTab("rehber")}><${Icon} n="bookOpen" s=${15}/> Hazır Şablonlar & Rehber</button>
              <button type="button" class="fs-btn" onClick=${() => go("ekosistem")}><${Icon} n="globe" s=${15}/> Kurumsal Tanıtım & Mimari</button>
            </div>
          </div>
          <img class="df-hero-img" src="brand/ecosystem/dot-ecosystem-hero.jpg" alt="Gitmapp Dot Ekosistem Mimarisi"/>
        </header>

        ${customOpen && html`<form class="fs-panel" onSubmit=${spawnCustom}>
          <b>Yeni Özel Dot Asistanı Tasarla</b>
          <div class="fs-grid2">
            <div class="fs-field"><label for="df-name">Dot Adı *</label><input id="df-name" class="fs-input" name="name" required placeholder="Örn. Finans & Mail Asistanım"/></div>
            <div class="fs-field"><label for="df-role">Görev Unvanı</label><input id="df-role" class="fs-input" name="roleTitle" placeholder="Örn. Günlük ERP, CRM ve Yönetici Asistanı"/></div>
            <div class="fs-field"><label for="df-cat">Uzmanlık Alanı</label><select id="df-cat" class="fs-select" name="category">
              <option value="yonetici">Yönetici & E-Posta</option>
              <option value="crm">CRM & Müşteri İlişkisi</option>
              <option value="erp">ERP & Finans / Stok</option>
              <option value="saha">Saha Satış & Demo</option>
              <option value="kisisel">Kişisel Asistan & Ölçüm</option>
              <option value="ozel">Özel Modül Uzmanı</option>
            </select></div>
            <div class="fs-field"><label for="df-acc">Vurgu Rengi</label><input id="df-acc" class="fs-input" type="color" name="accent" defaultValue="#2563eb"/></div>
          </div>
          <div class="fs-field"><label for="df-per">Nasıl Davransın ve Neleri Yönetebilsin?</label><textarea id="df-per" class="fs-textarea" name="persona" placeholder="Örn. Gelen mailleri özetlesin, satış fırsatlarını kaydetsin, haftalık nakit akışını tek ekranda ölçsün…"></textarea></div>
          <div class="fs-actions">
            <button type="submit" class="fs-btn primary" disabled=${busy === "custom"}>Dot’u Üret ve Canlıya Al</button>
            <button type="button" class="fs-btn" onClick=${() => setCustomOpen(false)}>Vazgeç</button>
          </div>
        </form>`}

        <nav class="fs-tabs" role="tablist" aria-label="Dot Fabrikası görünümleri">
          ${[
            ["sahne", `Canlı Zero-UI Sahne (${state?.agents?.length || 0})`],
            ["rehber", "Şablonlar & Öğretici Rehber (6)"],
            ["guvenlik", `Güvenlik Kalkanı & Denetim (${state?.summary?.pendingApprovals || 0})`],
          ].map(([k, l]) => html`<button type="button" role="tab" key=${k} aria-selected=${tab === k} class=${"fs-tab" + (tab === k ? " on" : "")} onClick=${() => setTab(k)}>${l}</button>`)}
        </nav>

        ${tab === "sahne" && html`
          ${!auth?.user ? html`<div class="fs-panel" style=${{ textAlign: "center", padding: "30px" }}>
            <h2>Kendi Dot Asistanlarını Üretmek İçin Giriş Yap</h2>
            <p style=${{ color: "var(--muted)" }}>Ürettiğin tüm Dot’lar, dinamik ERP/CRM modüllerin ve kayıtların yalnızca senin hesabında şifreli ve izole saklanır.</p>
            <div><button type="button" class="fs-btn primary" onClick=${() => openAuth("Dot Fabrikası için giriş yapın.")}>Giriş Yap / Başla</button></div>
          </div>` : !state?.agents?.length ? html`<div class="fs-panel">
            <b>İlk Dot’unu 1 Tıkla Üret</b>
            <p style=${{ color: "var(--muted)", margin: 0 }}>Aşağıdaki hazır uzman şablonlardan birini seçerek saniyeler içinde konuşarak yönetilen ERP, CRM veya Kişisel Yönetici Dot’unu başlat.</p>
            <div class="df-grid3">
              ${(catalog?.blueprints || []).map((bp) => html`<article key=${bp.id} class="df-card">
                <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3>${bp.name}</h3>
                  <span class="fs-badge info">${bp.starterModules.length} modül</span>
                </div>
                <p>${bp.summary}</p>
                <button type="button" class="fs-btn primary sm" disabled=${busy === bp.id} onClick=${() => spawnFromBlueprint(bp)}>Bu Dot’u Üret</button>
              </article>`)}
            </div>
          </div>` : html`<div class="df-stage">
            <aside class="fs-panel" aria-label="Ürettiğim Dot asistanları">
              <b>Dot Ekibim (${state.agents.length})</b>
              <div class="fs-deal-list">
                ${state.agents.map((a) => html`<button type="button" key=${a.id}
                  class=${"fs-deal-card" + (a.id === selectedId ? " on" : "")}
                  onClick=${() => {
                    setSelectedId(a.id);
                    const s = [...(a.turns || [])].reverse().find((t) => t.surface)?.surface || null;
                    setSurface(s);
                  }}>
                  <b><span>${a.name}</span><span class="fs-badge">v${a.version}</span></b>
                  <small>${a.roleTitle} · ${a.modules.length} modül</small>
                </button>`)}
              </div>
              <button type="button" class="fs-btn sm" onClick=${() => setTab("rehber")}><${Icon} n="plus" s=${14}/> Şablondan Yeni Dot</button>
            </aside>

            <section class="fs-panel" aria-label="Sesli ve yazılı Dot yönetimi">
              <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <div style=${{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span class=${"df-orb" + (listening ? " is-live" : "")} style=${{ background: activeAgent?.accent || "#2563eb" }} aria-hidden="true"><${Icon} n=${listening ? "mic" : "sparkles"} s=${19}/></span>
                  <div>
                    <b>${activeAgent?.name}</b>
                    <div style=${{ fontSize: "12.5px", color: "var(--muted)" }}>${activeAgent?.roleTitle}</div>
                  </div>
                </div>
                <button type="button" class=${"fs-btn sm" + (voiceReplyOn ? " primary" : "")} aria-label="Sesli yanıtı aç veya kapat" aria-pressed=${voiceReplyOn} onClick=${() => setVoiceReplyOn((v) => !v)}><${Icon} n=${voiceReplyOn ? "volume" : "volumeX"} s=${14}/> ${voiceReplyOn ? "Sesli açık" : "Sessiz"}</button>
              </div>
              <div class="fs-dot-feed" role="log" aria-label="Dot konuşması">
                ${(activeAgent?.turns || []).map((t) => html`<div key=${t.id} class=${"fs-msg " + (t.role === "dot" ? "dot" : "rep")}>
                  <small>${t.role === "dot" ? activeAgent.name : (t.channel === "voice" ? "Sen (Sesli)" : "Sen")}</small>
                  <div>${t.text}</div>
                </div>`)}
              </div>
              <div class="fs-actions">
                <button type="button" class="fs-btn sm" disabled=${busy === "speak"} onClick=${() => speak("Bugünkü mailleri özetle")}>Mailleri Özetle</button>
                <button type="button" class="fs-btn sm" disabled=${busy === "speak"} onClick=${() => speak("Durumu ölç ve KPI özetini ekrana getir")}>KPI Ölç</button>
                <button type="button" class="fs-btn sm" disabled=${busy === "speak"} onClick=${() => speak("Modülü geliştir: öncelik ve termin tarihi alanı ekle")}>Modülü Büyüt</button>
              </div>
              <form style=${{ display: "flex", gap: "8px" }} onSubmit=${(e) => { e.preventDefault(); speak(); }}>
                <input class="fs-input" aria-label="Dot’a komut veya kayıt söyle" value=${draft} onInput=${(e) => setDraft(e.target.value)} placeholder="Konuş veya yaz: “18.500 TL gider kaydet” / “Stok modülü kur”…"/>
                <button type="button" class=${"fs-btn " + (listening ? "danger" : "")} aria-label="Sesli konuş" onClick=${startVoice}><${Icon} n="mic" s=${16}/></button>
                <button type="submit" class="fs-btn primary" disabled=${busy === "speak" || !draft.trim()}>Uygula</button>
              </form>
            </section>

            <section class="df-surface" aria-label="Zero-UI Anlık Canlı Yüzey">
              <div class="df-surface-head">
                <div>
                  <span class="fs-badge ok">Anlık Zero-UI Ekranı</span>
                  <h3 style=${{ margin: "6px 0 0" }}>${surface?.title || activeAgent?.modules?.[0]?.title || "Canlı Çalışma Yüzeyi"}</h3>
                </div>
                ${surface?.version && html`<span class="fs-badge info">Şema v${surface.version}</span>`}
              </div>

              ${surface?.kpis?.length > 0 && html`<div class="fs-kpis">
                ${surface.kpis.map((k, i) => html`<div key=${i} class="fs-kpi"><small>${k.label}</small><strong>${k.value}</strong></div>`)}
              </div>`}

              ${surface?.kind === "approval" && html`<div class="df-guard-box" role="alert">
                <b><${Icon} n="shield" s=${15}/> Güvenlik Kalkanı · İnsan Onayı Gerekli</b>
                <div>${surface.summary}</div>
                <div class="fs-actions">
                  <button type="button" class="fs-btn success sm" onClick=${() => decideApproval(surface.approvalId, true)}>Onayla</button>
                  <button type="button" class="fs-btn danger sm" onClick=${() => decideApproval(surface.approvalId, false)}>Reddet</button>
                </div>
              </div>`}

              ${surface?.kind === "mail_summary" && html`<div class="df-rec-list">
                ${surface.items.length ? surface.items.map((it, idx) => html`<div key=${idx} class="df-rec-item">
                  <div><b>${it.subject}</b><div style=${{ fontSize: "12.5px", color: "var(--muted)" }}>${it.from} · ${it.summary}</div></div>
                  <span class=${"fs-badge " + (it.priority === "Acil" ? "warn" : "info")}>${it.priority}</span>
                </div>`) : html`<p style=${{ color: "var(--muted)" }}>Özetlenecek e-posta kaydı bekleniyor.</p>`}
              </div>`}

              ${(surface?.records || activeAgent?.modules?.[0]?.records) && surface?.kind !== "mail_summary" && surface?.kind !== "approval" && html`
                <div class="df-rec-list">
                  ${(surface?.records || activeAgent?.modules?.[0]?.records || []).length
                    ? (surface?.records || activeAgent?.modules?.[0]?.records || []).map((r) => html`<div key=${r.id} class=${"df-rec-item" + (surface?.highlightId === r.id ? " hl" : "")}>
                      <div>
                        <b>${r.title}</b>
                        <div style=${{ fontSize: "12px", color: "var(--muted)" }}>${r.created}${r.amountKurus ? " · " + tl(r.amountKurus) : ""}</div>
                      </div>
                      <button type="button" class=${"fs-btn sm " + (r.status === "tamamlandi" ? "success" : "")} onClick=${() => toggleRecordStatus(r)}>
                        ${r.status === "tamamlandi" ? "Tamamlandı ✓" : "Tamamla"}
                      </button>
                    </div>`)
                    : html`<p style=${{ color: "var(--muted)", fontSize: "13.5px" }}>Bu modülde henüz kayıt yok. Soldan konuşarak “12.500 TL gider kaydet” veya “Yeni müşteri ekle” demen yeterli.</p>`}
                </div>
              `}

              ${activeAgent?.modules?.length > 0 && html`<div style=${{ marginTop: "auto", paddingTop: "10px", borderTop: "1px solid var(--line)" }}>
                <small style=${{ color: "var(--muted)", display: "block", marginBottom: "6px" }}>Bu Dot’un Arka Plandaki Modülleri (Tıkla & Ekrana Getir)</small>
                <div class="fs-actions">
                  ${activeAgent.modules.map((m) => html`<button type="button" key=${m.id} class="fs-btn sm" onClick=${() => setSurface({ kind: "module", moduleId: m.id, title: m.title, version: m.version, kpis: m.kpis, fields: m.fields, records: m.records })}>
                    ${m.title} (v${m.version} · ${m.recordCount})
                  </button>`)}
                </div>
              </div>`}
            </section>
          </div>`}
        `}

        ${tab === "rehber" && html`<div style=${{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div class="fs-panel">
            <b>4 Adımda Kendi Kendini Geliştiren Dot Ekosistemi Nasıl Kurulur?</b>
            <div class="df-grid3">
              <div class="df-card"><b>1. Uzman Dot Üret</b><p>Yönetici, CRM, ERP veya Saha için tek tıkla ayrı bir Dot oluştur. Her Dot kendi hafızasına ve izin kalkanına sahiptir.</p></div>
              <div class="df-card"><b>2. Tasarımsız Konuşarak Yönet</b><p>Telefonda veya iPad’de konuş: “Mailleri özetle”, “35.000 TL fırsat kaydet” veya “Stok modülü kur”. Sadece istediğin kart ekrana gelir.</p></div>
              <div class="df-card"><b>3. Öz-Evrimle Modülü Büyüt</b><p>İhtiyaç değiştikçe “Bu modüle vade tarihi alanı ekle” de. Dot mevcut kayıtlarını koruyarak şemasını v2, v3 diye büyütür.</p></div>
            </div>
          </div>

          <div class="df-grid3">
            ${(catalog?.blueprints || []).map((bp) => html`<article key=${bp.id} class="df-card">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3>${bp.name}</h3>
                <span class="fs-badge info">${bp.category.toUpperCase()}</span>
              </div>
              <p>${bp.summary}</p>
              <div class="df-examples">
                <small style=${{ color: "var(--muted)", fontWeight: 700 }}>Örnek Sesli Komutlar:</small>
                ${bp.voiceExamples.map((ex, i) => html`<div key=${i} class="df-ex-pill">“${ex}”</div>`)}
              </div>
              <button type="button" class="fs-btn primary sm" disabled=${busy === bp.id} onClick=${() => spawnFromBlueprint(bp)}>Bu Dot’u Üret ve Dene</button>
            </article>`)}
          </div>
        </div>`}

        ${tab === "guvenlik" && html`<div class="fs-grid2">
          <div class="fs-panel">
            <b>Aktif Dot Güvenlik Kalkanı ${activeAgent ? `(${activeAgent.name})` : ""}</b>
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
            ` : html`<p style=${{ color: "var(--muted)" }}>İzinleri görmek için önce bir Dot üretin.</p>`}
          </div>

          <div class="fs-panel">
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
