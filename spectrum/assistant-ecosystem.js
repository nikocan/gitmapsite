/* Gitmapp v9.11.0 — Hazır Araçlar (148+), Asistan Keşfet/Uyarla, Bağlı Projeler & Değerlendirme */
(function () {
  "use strict";

  const SCOPE_LABELS = {
    "": "Tümü",
    kisisel: "Kişisel",
    is: "İş & ERP",
    hibrit: "Hibrit"
  };

  const VIEW_LABELS = {
    cards: "Kartlar",
    table: "Tablo",
    board: "Kanban"
  };

  window.GitmappAssistantEcosystem = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useMemo, useRef } = React;

    function ToolsCatalogExplorer({
      auth,
      openAuth,
      activeAgentId,
      agents = [],
      onInstalled,
      startTemplate,
      variant = "workspace"
    }) {
      const [data, setData] = useState({ categories: [], items: [], total: 0 });
      const [loading, setLoading] = useState(true);
      const [category, setCategory] = useState("");
      const [scope, setScope] = useState("");
      const [outputKind, setOutputKind] = useState("");
      const [q, setQ] = useState("");
      const [targetAgentId, setTargetAgentId] = useState(activeAgentId || "");
      const [limit, setLimit] = useState(variant === "discover" ? 12 : 24);
      const [busyId, setBusyId] = useState("");

      useEffect(() => {
        if (activeAgentId && (!targetAgentId || !agents.some((a) => a.id === targetAgentId))) {
          setTargetAgentId(activeAgentId);
        } else if (!targetAgentId && agents.length) {
          setTargetAgentId(agents[0].id);
        }
      }, [activeAgentId, agents]);

      useEffect(() => {
        let on = true;
        setLoading(true);
        api("GET", "/api/tools-catalog?limit=200")
          .then((res) => { if (on && res) setData(res); })
          .catch((e) => { if (on) toast?.(e.message || "Araç kataloğu yüklenemedi."); })
          .finally(() => { if (on) setLoading(false); });
        return () => { on = false; };
      }, []);

      const filtered = useMemo(() => {
        const ql = q.trim().toLocaleLowerCase("tr");
        return (data.items || []).filter((t) => {
          if (category && t.category !== category) return false;
          if (scope && t.scope !== scope) return false;
          if (outputKind === "studio" && t.outputKind === "module") return false;
          if (outputKind === "module" && t.outputKind !== "module") return false;
          if (ql) {
            const hay = `${t.title} ${t.summary} ${t.categoryLabel || ""} ${(t.tags || []).join(" ")}`.toLocaleLowerCase("tr");
            if (!hay.includes(ql)) return false;
          }
          return true;
        });
      }, [data.items, category, scope, outputKind, q]);

      const visible = filtered.slice(0, limit);

      async function handleInstall(tool) {
        if (!auth?.user) {
          openAuth?.();
          return;
        }
        setBusyId(tool.id);
        try {
          const aid = targetAgentId || agents[0]?.id || "";
          if (aid) {
            const res = await api("POST", `/api/dot-factory/agents/${encodeURIComponent(aid)}/install-tool`, { toolId: tool.id });
            toast?.(`“${tool.title}” asistanına kuruldu`);
            await onInstalled?.(res.module, aid, null);
          } else {
            const res = await api("POST", "/api/dot-factory/agents/from-tool", { toolId: tool.id });
            toast?.(`“${res.agent?.name || tool.title}” asistanı oluşturuldu`);
            await onInstalled?.(null, res.agent?.id, res.agent);
          }
        } catch (err) {
          toast?.(err.message || "Araç kurulamadı.");
        } finally {
          setBusyId("");
        }
      }

      function handleOpenStudio(tool) {
        const kind = tool.outputKind === "game" ? "game" : tool.outputKind === "web" ? "site" : "app";
        if (typeof startTemplate === "function") {
          startTemplate({ prompt: tool.studioPrompt, kind, title: tool.title });
          return;
        }
        go?.("studio", { prompt: tool.studioPrompt });
      }

      return html`<section class="ae-section" aria-label="Hazır Araçlar Kataloğu">
        <div class="ae-card">
          <div class="ae-head">
            <div>
              <h3>Hazır Araç & Şablon Kataloğu (${data.total || filtered.length}+)</h3>
              <p class="ae-sub">Sağlık, spor, iş ERP, ürün atama, CRM, görev, not, iletişim, finans ve oyun tasarımı için tek tıkla kurulabilir araçlar. İstersen asistanına modül olarak kur, istersen Stüdyo’da web/oyun uygulamasına dönüştür.</p>
            </div>
            ${agents.length > 0 && html`
              <select
                class="ae-select"
                aria-label="Modülün kurulacağı hedef asistan"
                value=${targetAgentId}
                onChange=${(e) => setTargetAgentId(e.target.value)}>
                ${agents.map((a) => html`<option key=${a.id} value=${a.id}>Hedef: ${a.name}</option>`)}
              </select>
            `}
          </div>

          <div class="ae-chips" role="tablist" aria-label="Araç kategorileri">
            <button
              type="button"
              role="tab"
              aria-selected=${category === "" ? "true" : "false"}
              class=${"ae-chip" + (category === "" ? " is-on" : "")}
              onClick=${() => { setCategory(""); setLimit(24); }}>
              Tümü (${data.total || 0})
            </button>
            ${(data.categories || []).map((c) => html`
              <button
                key=${c.id}
                type="button"
                role="tab"
                aria-selected=${category === c.id ? "true" : "false"}
                class=${"ae-chip" + (category === c.id ? " is-on" : "")}
                onClick=${() => { setCategory(c.id); setLimit(24); }}>
                ${c.label}
              </button>
            `)}
          </div>

          <div class="ae-toolbar">
            <input
              type="search"
              class="ae-input"
              aria-label="Hazır araçlarda ara"
              placeholder="Örn. stok eşiği, ürün atama, su takibi, CRM, RPG oyunu…"
              value=${q}
              onInput=${(e) => { setQ(e.target.value); setLimit(24); }}
            />
            <select
              class="ae-select"
              aria-label="Kullanım kapsamı"
              value=${scope}
              onChange=${(e) => setScope(e.target.value)}>
              ${Object.entries(SCOPE_LABELS).map(([k, v]) => html`<option key=${k} value=${k}>Kapsam: ${v}</option>`)}
            </select>
            <select
              class="ae-select"
              aria-label="Çıktı türü"
              value=${outputKind}
              onChange=${(e) => setOutputKind(e.target.value)}>
              <option value="">Tüm Çıktılar</option>
              <option value="module">Asistan Modülü</option>
              <option value="studio">Web / Oyun Uygulaması</option>
            </select>
          </div>
        </div>

        ${loading
          ? html`<p class="ae-sub" role="status">Hazır araç kataloğu yükleniyor…</p>`
          : !visible.length
            ? html`<div class="ae-card"><p class="ae-sub">Aramanızla eşleşen araç bulunamadı. Filtreleri sıfırlamayı deneyin.</p></div>`
            : html`<div class="ae-grid">
                ${visible.map((tool) => html`
                  <article key=${tool.id} class="ae-item">
                    <div>
                      <div class="ae-badges">
                        <span class="ae-pill">${tool.categoryLabel || tool.category}</span>
                        <span class="ae-pill">${SCOPE_LABELS[tool.scope] || "Hibrit"}</span>
                        <span class="ae-pill">${VIEW_LABELS[tool.viewMode] || "Kartlar"}</span>
                        ${(tool.moduleSpec?.rules || []).length > 0 && html`<span class="ae-pill is-warn">${tool.moduleSpec.rules.length} Kural</span>`}
                      </div>
                      <h4 class="ae-item-title">${tool.title}</h4>
                      <p class="ae-item-desc">${tool.summary}</p>
                    </div>
                    <div class="ae-acts">
                      <button
                        type="button"
                        class="ae-btn pri"
                        disabled=${busyId === tool.id}
                        onClick=${() => handleInstall(tool)}>
                        ${busyId === tool.id ? "Kuruluyor…" : (targetAgentId ? "Asistana Kur" : "Asistanla Başlat")}
                      </button>
                      <button
                        type="button"
                        class="ae-btn"
                        onClick=${() => handleOpenStudio(tool)}>
                        Stüdyoda Geliştir
                      </button>
                    </div>
                  </article>
                `)}
              </div>`}

        ${filtered.length > visible.length && html`
          <div class="ae-acts">
            <button type="button" class="ae-btn" onClick=${() => setLimit((n) => n + 24)}>
              Daha fazla göster (${filtered.length - visible.length} kaldı)
            </button>
          </div>
        `}
      </section>`;
    }

    function AssistantShowcaseGallery({ auth, openAuth, onAdapted, refreshKey = 0, variant = "workspace" }) {
      const [data, setData] = useState({ categories: [], items: [], total: 0 });
      const [loading, setLoading] = useState(true);
      const [category, setCategory] = useState("");
      const [scope, setScope] = useState("");
      const [sort, setSort] = useState("score");
      const [q, setQ] = useState("");
      const [busyId, setBusyId] = useState("");
      const [previewItem, setPreviewItem] = useState(null);
      const dialogRef = useRef(null);

      const loadShowcase = () => {
        setLoading(true);
        api("GET", `/api/assistant-showcase?limit=80&sort=${encodeURIComponent(sort)}`)
          .then((res) => { if (res) setData(res); })
          .catch((e) => toast?.(e.message || "Keşfet asistanları yüklenemedi."))
          .finally(() => setLoading(false));
      };

      useEffect(() => { loadShowcase(); }, [refreshKey, sort]);

      useEffect(() => {
        const dlg = dialogRef.current;
        if (!dlg) return;
        if (previewItem && !dlg.open) dlg.showModal();
        else if (!previewItem && dlg.open) dlg.close();
      }, [previewItem]);

      const filtered = useMemo(() => {
        const ql = q.trim().toLocaleLowerCase("tr");
        return (data.items || []).filter((it) => {
          if (category && it.category !== category) return false;
          if (scope && it.scope !== scope) return false;
          if (ql) {
            const hay = `${it.title} ${it.summary} ${it.authorName} ${(it.tags || []).join(" ")}`.toLocaleLowerCase("tr");
            if (!hay.includes(ql)) return false;
          }
          return true;
        });
      }, [data.items, category, scope, q]);

      async function handleInspire(item) {
        if (!auth?.user) { openAuth?.(); return; }
        try {
          const res = await api("POST", `/api/assistant-showcase/${encodeURIComponent(item.id)}/inspire`, {});
          setData((prev) => ({
            ...prev,
            items: (prev.items || []).map((x) => x.id === item.id ? { ...x, inspiredByMe: res.inspired, inspireCount: res.inspireCount } : x)
          }));
        } catch (err) {
          toast?.(err.message || "Beğeni kaydedilemedi.");
        }
      }

      async function handleAdapt(item) {
        if (!auth?.user) { openAuth?.(); return; }
        setBusyId(item.id);
        try {
          const res = await api("POST", `/api/assistant-showcase/${encodeURIComponent(item.id)}/adapt`, {});
          setData((prev) => ({
            ...prev,
            items: (prev.items || []).map((x) => x.id === item.id ? { ...x, adaptCount: (x.adaptCount || 0) + 1 } : x)
          }));
          setPreviewItem(null);
          toast?.(`“${res.agent?.name || item.title}” hesabına uyarlandı`);
          await onAdapted?.(res.agent);
        } catch (err) {
          toast?.(err.message || "Asistan uyarlanamadı.");
        } finally {
          setBusyId("");
        }
      }

      return html`<section class="ae-section" aria-label="Asistan Keşfet ve Uyarla Vitrini">
        <div class="ae-card">
          <div class="ae-head">
            <div>
              <h3>Asistan Keşfet & İlham Merkezi (${filtered.length})</h3>
              <p class="ae-sub">Topluluk ve Gitmapp ekibi tarafından hazırlanıp otomatik kalite ve gizlilik puanından geçen asistanlar. Beğendiğin mimariyi tek tıkla sıfır kayıt izolasyonuyla kendi hesabına uyarla.</p>
            </div>
          </div>

          <div class="ae-chips" role="tablist" aria-label="Vitrin kategorileri">
            <button
              type="button"
              role="tab"
              aria-selected=${category === "" ? "true" : "false"}
              class=${"ae-chip" + (category === "" ? " is-on" : "")}
              onClick=${() => setCategory("")}>
              Tümü
            </button>
            ${(data.categories || []).map((c) => html`
              <button
                key=${c.id}
                type="button"
                role="tab"
                aria-selected=${category === c.id ? "true" : "false"}
                class=${"ae-chip" + (category === c.id ? " is-on" : "")}
                onClick=${() => setCategory(c.id)}>
                ${c.label}
              </button>
            `)}
          </div>

          <div class="ae-toolbar">
            <input
              type="search"
              class="ae-input"
              aria-label="Keşfet asistanlarında ara"
              placeholder="Asistan veya rol ara… (örn. stok, sağlık, oyun, CRM)"
              value=${q}
              onInput=${(e) => setQ(e.target.value)}
            />
            <select class="ae-select" aria-label="Vitrin kapsamı" value=${scope} onChange=${(e) => setScope(e.target.value)}>
              ${Object.entries(SCOPE_LABELS).map(([k, v]) => html`<option key=${k} value=${k}>Kapsam: ${v}</option>`)}
            </select>
            <select class="ae-select" aria-label="Vitrin sıralaması" value=${sort} onChange=${(e) => setSort(e.target.value)}>
              <option value="score">En Yüksek Puan</option>
              <option value="popular">En Çok Uyarlanan</option>
              <option value="recent">En Yeni</option>
            </select>
          </div>
        </div>

        ${loading
          ? html`<p class="ae-sub" role="status">Vitrin asistanları yükleniyor…</p>`
          : !filtered.length
            ? html`<div class="ae-card"><p class="ae-sub">Seçilen filtrede vitrin asistanı bulunamadı.</p></div>`
            : html`<div class="ae-grid">
                ${filtered.slice(0, variant === "discover" ? 12 : 36).map((item) => html`
                  <article key=${item.id} class="ae-item">
                    <div>
                      <div class="ae-badges">
                        <span class=${"ae-pill " + (item.placement === "featured" ? "is-featured" : "is-discover")}>
                          ${item.badge || (item.placement === "featured" ? "Öne Çıkan" : "Keşfet")} · ${item.score}/100
                        </span>
                        <span class="ae-pill">${SCOPE_LABELS[item.scope] || "Hibrit"}</span>
                        <span class="ae-pill">${(item.blueprint?.moduleSpecs || []).length} Modül</span>
                      </div>
                      <h4 class="ae-item-title">${item.title}</h4>
                      <p class="ae-item-desc">${item.summary}</p>
                      <p class="ae-item-desc">Hazırlayan: ${item.authorName || "Gitmapp"} · ${item.adaptCount || 0} uyarlama</p>
                    </div>
                    <div class="ae-acts">
                      <button
                        type="button"
                        class="ae-btn pri"
                        disabled=${busyId === item.id}
                        onClick=${() => handleAdapt(item)}>
                        ${busyId === item.id ? "Uyarlanıyor…" : "Kendine Uyarla"}
                      </button>
                      <button type="button" class="ae-btn" onClick=${() => setPreviewItem(item)}>Önizle</button>
                      <button
                        type="button"
                        class="ae-btn"
                        aria-label=${"İlham verdi beğenisi: " + item.title}
                        onClick=${() => handleInspire(item)}>
                        ${item.inspiredByMe ? "★" : "☆"} ${item.inspireCount || 0}
                      </button>
                    </div>
                  </article>
                `)}
              </div>`}

        <dialog
          ref=${dialogRef}
          class="ae-dialog"
          aria-labelledby="aePreviewTitle"
          onCancel=${(e) => { e.preventDefault(); setPreviewItem(null); }}
          onClick=${(e) => { if (e.target === dialogRef.current) setPreviewItem(null); }}>
          ${previewItem && html`
            <div>
              <div class="ae-dialog-head">
                <h3 id="aePreviewTitle">${previewItem.title}</h3>
                <button type="button" class="ae-btn" aria-label="Önizlemeyi kapat" onClick=${() => setPreviewItem(null)}>Kapat</button>
              </div>
              <div class="ae-dialog-body">
                <div class="ae-badges">
                  <span class=${"ae-pill " + (previewItem.placement === "featured" ? "is-featured" : "is-discover")}>
                    ${previewItem.badge} (${previewItem.score}/100)
                  </span>
                  <span class="ae-pill">Hazırlayan: ${previewItem.authorName}</span>
                  <span class="ae-pill">${SCOPE_LABELS[previewItem.scope] || "Hibrit"}</span>
                </div>
                <p class="ae-sub">${previewItem.summary}</p>
                <div class="ae-dims">
                  ${[
                    ["Yapılandırma", previewItem.dimensions?.yapilandirma],
                    ["İşlevsellik", previewItem.dimensions?.islevsellik],
                    ["Otomasyon & Kurallar", previewItem.dimensions?.otomasyonVeKurallar],
                    ["Açıklık & Uyarlama", previewItem.dimensions?.aciklikVeUyarlanabilirlik]
                  ].map(([lbl, val]) => html`
                    <div key=${lbl} class="ae-dim">
                      <div class="ae-dim-top"><span>${lbl}</span><span>${Number(val || 0)}/25</span></div>
                      <div class="ae-bar"><div class="ae-bar-fill" style=${{ width: `${Math.min(100, Math.round((Number(val || 0) / 25) * 100))}%` }}></div></div>
                    </div>
                  `)}
                </div>
                <div>
                  <strong>Modül Planı (${(previewItem.blueprint?.moduleSpecs || []).length}) — Kişisel veri içermez</strong>
                  <div class="ae-badges" style=${{ marginTop: 8 }}>
                    ${(previewItem.blueprint?.moduleSpecs || []).map((m, idx) => html`
                      <span key=${idx} class="ae-pill">${m.title} (${VIEW_LABELS[m.viewMode] || "Kartlar"}${m.rules?.length ? `, ${m.rules.length} kural` : ""})</span>
                    `)}
                  </div>
                </div>
                <div class="ae-acts">
                  <button type="button" class="ae-btn pri" disabled=${busyId === previewItem.id} onClick=${() => handleAdapt(previewItem)}>
                    ${busyId === previewItem.id ? "Uyarlanıyor…" : "Kendi Hesabıma Uyarla"}
                  </button>
                </div>
              </div>
            </div>
          `}
        </dialog>
      </section>`;
    }

    function AssistantEvaluatePublishCard({ agent, onPublished }) {
      const [summary, setSummary] = useState("");
      const [result, setResult] = useState(null);
      const [busy, setBusy] = useState(false);

      useEffect(() => {
        setResult(null);
        setSummary("");
      }, [agent?.id]);

      if (!agent) return null;

      async function runEval(publish) {
        setBusy(true);
        try {
          const res = await api("POST", `/api/dot-factory/agents/${encodeURIComponent(agent.id)}/evaluate-publish`, {
            publish: Boolean(publish),
            summary: summary.trim() || undefined
          });
          setResult(res);
          if (res.published) {
            toast?.(`Tebrikler! ${res.evaluation?.score}/100 puanla Keşfet'e yerleşti.`);
            onPublished?.(res);
          } else if (publish) {
            toast?.(res.reason || "Vitrine yayınlamak için geliştirme önerilerini tamamlayın.");
          }
        } catch (err) {
          toast?.(err.message || "Değerlendirme yapılamadı.");
        } finally {
          setBusy(false);
        }
      }

      const ev = result?.evaluation;

      return html`<div class="ae-card">
        <div class="ae-head">
          <div>
            <h4>Otomatik Kalite Değerlendirmesi & Keşfet Vitrini</h4>
            <p class="ae-sub">Asistan mimariniz 4 boyutta (0–100) puanlanır; yüksek puanlı şablonlar Keşfet vitrinine yerleştirilir. Kişisel kayıtlarınız, e-postalarınız ve API anahtarlarınız asla paylaşılmaz.</p>
          </div>
          ${ev && html`
            <span class=${"ae-pill " + (ev.placement === "featured" ? "is-featured" : ev.placement === "discover" ? "is-discover" : "is-warn")}>
              ${ev.badge} · ${ev.score}/100
            </span>
          `}
        </div>

        <div class="ae-toolbar">
          <input
            type="text"
            class="ae-input"
            aria-label="Keşfet vitrini için kısa açıklama"
            placeholder="Vitrin özeti (isteğe bağlı — boş bırakırsan rol tanımın kullanılır)"
            value=${summary}
            onInput=${(e) => setSummary(e.target.value)}
          />
          <button type="button" class="ae-btn" disabled=${busy} onClick=${() => runEval(false)}>
            Puanla
          </button>
          <button type="button" class="ae-btn pri" disabled=${busy} onClick=${() => runEval(true)}>
            ${busy ? "İşleniyor…" : "Değerlendir ve Keşfet'e Gönder"}
          </button>
        </div>

        ${ev && html`
          <div>
            <div class="ae-dims">
              ${[
                ["Yapılandırma", ev.dimensions?.yapilandirma],
                ["İşlevsellik & Modüller", ev.dimensions?.islevsellik],
                ["Otomasyon & Kurallar", ev.dimensions?.otomasyonVeKurallar],
                ["Açıklık & Uyarlama", ev.dimensions?.aciklikVeUyarlanabilirlik]
              ].map(([lbl, val]) => html`
                <div key=${lbl} class="ae-dim">
                  <div class="ae-dim-top"><span>${lbl}</span><span>${Number(val || 0)}/25</span></div>
                  <div class="ae-bar"><div class="ae-bar-fill" style=${{ width: `${Math.min(100, Math.round((Number(val || 0) / 25) * 100))}%` }}></div></div>
                </div>
              `)}
            </div>
            ${ev.improvements?.length > 0 && html`
              <p class="ae-sub" style=${{ marginTop: 10 }}>
                <strong>Geliştirme Önerileri:</strong> ${ev.improvements.join(" · ")}
              </p>
            `}
          </div>
        `}
      </div>`;
    }

    function LinkedStudioAppsPanel({ agent, myApps = [], onChanged }) {
      const [linked, setLinked] = useState([]);
      const [selAppId, setSelAppId] = useState("");
      const [busy, setBusy] = useState(false);

      const loadLinked = () => {
        if (!agent?.id) { setLinked([]); return; }
        api("GET", `/api/dot-factory/agents/${encodeURIComponent(agent.id)}/linked-apps`)
          .then((res) => setLinked(Array.isArray(res?.linkedApps) ? res.linkedApps : []))
          .catch(() => setLinked([]));
      };

      useEffect(() => { loadLinked(); }, [agent?.id]);

      useEffect(() => {
        const available = (myApps || []).filter((a) => !linked.some((l) => l.appId === a.id));
        if (available.length && !available.some((a) => a.id === selAppId)) {
          setSelAppId(available[0].id);
        }
      }, [myApps, linked]);

      if (!agent) return null;
      const availableApps = (myApps || []).filter((a) => !linked.some((l) => l.appId === a.id));

      async function linkApp() {
        if (!selAppId) return;
        setBusy(true);
        try {
          const res = await api("POST", `/api/dot-factory/agents/${encodeURIComponent(agent.id)}/linked-apps`, { appId: selAppId });
          setLinked(res.linkedApps || []);
          toast?.("Proje asistanın ana ekranına bağlandı");
          onChanged?.();
        } catch (err) {
          toast?.(err.message || "Proje bağlanamadı.");
        } finally {
          setBusy(false);
        }
      }

      async function unlinkApp(appId) {
        setBusy(true);
        try {
          const res = await api("DELETE", `/api/dot-factory/agents/${encodeURIComponent(agent.id)}/linked-apps/${encodeURIComponent(appId)}`);
          setLinked(res.linkedApps || []);
          toast?.("Proje bağlantısı kaldırıldı");
          onChanged?.();
        } catch (err) {
          toast?.(err.message || "Bağlantı kaldırılamadı.");
        } finally {
          setBusy(false);
        }
      }

      return html`<div class="ae-card">
        <div class="ae-head">
          <div>
            <h4>Bağlı Stüdyo Uygulamalarım & Oyunlar</h4>
            <p class="ae-sub">Gitmapp Stüdyo’da geliştirdiğin ERP, CRM veya oyun projelerini asistanın Apple SpringBoard ekranında ikon olarak açılabilir hale getir.</p>
          </div>
          <span class="ae-pill">${linked.length} Bağlı</span>
        </div>

        ${linked.length > 0 && html`
          <div class="ae-linked-list">
            ${linked.map((l) => html`
              <span key=${l.appId} class="ae-linked-pill">
                <span>${l.emoji || "✨"} ${l.title}</span>
                <button
                  type="button"
                  class="ae-btn"
                  aria-label=${"Bağlantıyı kaldır: " + l.title}
                  disabled=${busy}
                  onClick=${() => unlinkApp(l.appId)}>
                  Kaldır
                </button>
              </span>
            `)}
          </div>
        `}

        ${availableApps.length > 0
          ? html`<div class="ae-toolbar">
              <select
                class="ae-select"
                aria-label="Asistana bağlanacak Stüdyo projesi"
                value=${selAppId}
                onChange=${(e) => setSelAppId(e.target.value)}>
                ${availableApps.map((a) => html`<option key=${a.id} value=${a.id}>${a.title} (${a.category || "proje"})</option>`)}
              </select>
              <button type="button" class="ae-btn pri" disabled=${busy || !selAppId} onClick=${linkApp}>
                Asistana Bağla
              </button>
            </div>`
          : html`<p class="ae-sub">Bağlanabilecek yeni Stüdyo projen yoksa Stüdyo veya Projeler sekmesinden yeni bir ERP, web aracı ya da oyun başlatabilirsin.</p>`}
      </div>`;
    }

    function ConnectedAccountsStrip({ agent, go: nav }) {
      const [connections, setConnections] = useState([]);

      useEffect(() => {
        if (!agent?.id) { setConnections([]); return; }
        api("GET", `/api/dot-factory/agents/${encodeURIComponent(agent.id)}/account-connections`)
          .then((res) => setConnections(Array.isArray(res?.connections) ? res.connections : []))
          .catch(() => setConnections([]));
      }, [agent?.id]);

      if (!agent || !connections.length) return null;

      return html`<div class="ae-card">
        <div class="ae-head">
          <div>
            <h4>Bağlı Hesaplar & Çalışma Entegrasyonları</h4>
            <p class="ae-sub">Asistanının güvenle okuyabildiği hesap bağlantıları.</p>
          </div>
          <button type="button" class="ae-btn" onClick=${() => (nav || go)?.("baglantilar")}>
            Bağlantıları Yönet
          </button>
        </div>
        <div class="ae-conn-strip">
          ${connections.map((c) => html`
            <button
              key=${c.id}
              type="button"
              class=${"ae-conn-btn" + (c.connected ? " is-on" : "")}
              onClick=${() => (nav || go)?.(c.actionView || "baglantilar")}>
              <span class="ae-conn-dot" aria-hidden="true"></span>
              <span>${c.label}: ${c.detail}</span>
            </button>
          `)}
        </div>
      </div>`;
    }

    return {
      ToolsCatalogExplorer,
      AssistantShowcaseGallery,
      AssistantEvaluatePublishCard,
      LinkedStudioAppsPanel,
      ConnectedAccountsStrip
    };
  };
})();
