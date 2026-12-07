/* Gitmapp v6.64.0 — Antigravity / ChatGPT-style Live Right Web & Workspace Drawer */
window.GitmappRightWebPanel = function ({ React, html, Icon, api }) {
  const { useState, useEffect, useRef } = React;

  const BOOKMARKS = [
    { label: "GitHub", url: "https://github.com" },
    { label: "MDN Web", url: "https://developer.mozilla.org" },
    { label: "Google AI", url: "https://ai.google.dev" },
    { label: "Wikipedia", url: "https://tr.wikipedia.org" }
  ];

  const QUICK_COMMANDS = [
    { cmd: "/plan", title: "Mimari plan çıkar", desc: "Önce ekranları, veri modelini ve görevleri planla", text: "Bu proje için önce ekranları, veri modelini ve adım adım uygulama planını çıkar: " },
    { cmd: "/tasarım", title: "Antigravity UI yenile", desc: "Koyu/açık tema, kontrast ve mikro etkileşimleri yükselt", text: "Arayüzü Antigravity tarzı sade, yüksek kontrastlı ve pürüzsüz mikro etkileşimlerle yenile: " },
    { cmd: "/oyun", title: "Etkileşimli 2D/3D oyun", desc: "60fps Canvas oyun döngüsü, skor ve klavye/dokunmatik kontrol", text: "Akıcı 60fps Canvas döngüsü, skor tablosu ve mobil kontrolleri olan bir oyun yap: " },
    { cmd: "/incele", title: "Kod ve hata denetimi", desc: "Erişilebilirlik, responsive ve mantık hatalarını bul", text: "Mevcut projedeki arayüz, responsive ve mantık hatalarını inceleyip düzelt." },
    { cmd: "@bağlantı", title: "API / Eklenti bağla", desc: "GitHub, Supabase, WhatsApp veya özel API ekle", text: "Projeye gerçek veri/eklenti entegrasyonu ekle: " }
  ];

  const normalizeUrl = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return "https://" + s;
    return "";
  };

  function RightWebPanel({ open, onClose, onSendPrompt, go, auth, context }) {
    const [tab, setTab] = useState("web");
    const [viewMode, setViewMode] = useState("reader"); // "reader" | "embed"
    const [device, setDevice] = useState("desktop"); // "desktop" | "mobile"
    const [wide, setWide] = useState(false);
    const [width, setWidth] = useState(480);
    const [resizing, setResizing] = useState(false);

    const [typedUrl, setTypedUrl] = useState("https://developer.mozilla.org");
    const [activeUrl, setActiveUrl] = useState("");
    const [history, setHistory] = useState([]);
    const [histIdx, setHistIdx] = useState(-1);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [pageData, setPageData] = useState(null);
    const [selectedIdx, setSelectedIdx] = useState([]);
    const [tplSector, setTplSector] = useState("all");
    const [tplQuery, setTplQuery] = useState("");
    const abortRef = useRef(null);

    const catalog50 = window.GM_PREMIUM_MOBILE_50 || { SECTORS: [], TEMPLATES: [] };
    const filteredTemplates = catalog50.TEMPLATES.filter((t) => {
      if (tplSector !== "all" && t.sector !== tplSector) return false;
      const q = tplQuery.trim().toLowerCase();
      if (!q) return true;
      return (t.title + " " + t.subtitle + " " + t.sectorLabel + " " + t.skills.join(" ")).toLowerCase().includes(q);
    });

    useEffect(() => {
      const shell = document.querySelector(".app.work-shell");
      if (!shell) return;
      shell.classList.toggle("ag-right-open", !!open);
      shell.classList.toggle("ag-right-wide", !!(open && wide));
      shell.style.setProperty("--ag-panel-w", width + "px");
      return () => { shell.classList.remove("ag-right-open", "ag-right-wide"); };
    }, [open, wide, width]);

    useEffect(() => {
      if (!open) return;
      const onKey = (e) => { if (e.key === "Escape") onClose(); };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [open, onClose]);

    useEffect(() => () => abortRef.current?.abort(), []);

    function startResize(e) {
      e.preventDefault();
      setResizing(true);
      const startX = e.clientX;
      const startW = width;
      const move = (ev) => {
        const next = Math.max(360, Math.min(820, startW + (startX - ev.clientX)));
        setWidth(next);
      };
      const up = () => {
        setResizing(false);
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
    }

    async function loadPage(raw, pushHistory = true) {
      const url = normalizeUrl(raw);
      if (!url) { setError("Geçerli bir https:// web adresi girin."); return; }
      setTypedUrl(url);
      setActiveUrl(url);
      setError("");
      if (pushHistory) {
        setHistory((prev) => {
          const next = [...prev.slice(0, histIdx + 1), url].slice(-12);
          setHistIdx(next.length - 1);
          return next;
        });
      }
      if (viewMode === "embed") return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setBusy(true);
      setSelectedIdx([]);
      try {
        const res = await api("POST", "/api/studio/web-reference", { url }, ctrl.signal);
        if (abortRef.current !== ctrl) return;
        setPageData(res.page || null);
      } catch (err) {
        if (!ctrl.signal.aborted && abortRef.current === ctrl) {
          setPageData(null);
          setError(err.status === 401
            ? "Web sayfasını okuyucu modunda incelemek için giriş yapın ya da üstten 'Gömülü Web' moduna geçin."
            : err.message || "Sayfa incelenemedi. 'Gömülü Web' modunu deneyebilirsiniz.");
        }
      } finally {
        if (abortRef.current === ctrl) { abortRef.current = null; setBusy(false); }
      }
    }

    function navHistory(delta) {
      const next = histIdx + delta;
      if (next < 0 || next >= history.length) return;
      setHistIdx(next);
      loadPage(history[next], false);
    }

    function sendWebPrompt(kind) {
      const sections = Array.isArray(pageData?.sections) ? pageData.sections : [];
      const picked = selectedIdx.length ? selectedIdx.map((i) => sections[i]).filter(Boolean) : sections.slice(0, 3);
      const excerpt = picked.map((s) => `${s.heading || "Bölüm"}: ${String(s.text || "").slice(0, 400)}`).join("\n");
      const map = {
        summary: `Şu web sayfasını (${activeUrl}) kısa maddelerle özetle:\n${excerpt}`,
        design: `Şu web sayfasının (${activeUrl}) tasarım hiyerarşisini, renk/tipografi yapısını ve UX akışını analiz et:\n${excerpt}`,
        adapt: `Şu web sayfasındaki (${activeUrl}) iyi işlevleri ve düzeni mevcut projeme özgün biçimde uyarla:\n${excerpt}`
      };
      onSendPrompt?.(map[kind] || map.summary);
    }

    const sections = Array.isArray(pageData?.sections) ? pageData.sections : [];

    return html`
      <aside
        class=${"ag-right-panel" + (open ? " open" : "") + (wide ? " wide" : "") + (resizing ? " resizing" : "")}
        style=${{ "--ag-panel-w": width + "px" }}
        aria-label="Canlı Web ve Çalışma Yan Paneli"
        aria-hidden=${!open}
      >
        <div class="ag-resize-handle" onPointerDown=${startResize} title="Genişliği ayarla" aria-hidden="true"></div>

        <header class="ag-rp-head">
          <div class="ag-rp-tabs" role="tablist" aria-label="Sağ panel sekmeleri">
            <button type="button" role="tab" aria-selected=${tab === "web"} onClick=${() => setTab("web")}>
              <${Icon} n="globe" s=${14}/> Canlı Web
            </button>
            <button type="button" role="tab" aria-selected=${tab === "templates"} onClick=${() => setTab("templates")}>
              <${Icon} n="layers" s=${14}/> 50 Şablon
            </button>
            <button type="button" role="tab" aria-selected=${tab === "workspace"} onClick=${() => setTab("workspace")}>
              <${Icon} n="sparkles" s=${14}/> Çalışma
            </button>
            <button type="button" role="tab" aria-selected=${tab === "commands"} onClick=${() => setTab("commands")}>
              <${Icon} n="zap" s=${14}/> Eylemler
            </button>
          </div>
          <div class="ag-rp-acts">
            <button type="button" class="ag-rp-ib" title=${wide ? "Normal genişlik" : "Genişlet"} aria-label=${wide ? "Paneli daralt" : "Paneli genişlet"} onClick=${() => setWide((v) => !v)}>
              <${Icon} n=${wide ? "minimize" : "maximize"} s=${15}/>
            </button>
            <button type="button" class="ag-rp-ib" title="Kapat (Esc)" aria-label="Sağ paneli kapat" onClick=${onClose}>
              <${Icon} n="x" s=${16}/>
            </button>
          </div>
        </header>

        <div class="ag-rp-body">
          ${tab === "web" && html`
            <form class="ag-web-bar" onSubmit=${(e) => { e.preventDefault(); loadPage(typedUrl); }}>
              <button type="button" class="ag-rp-ib" disabled=${histIdx <= 0} aria-label="Geri" title="Geri" onClick=${() => navHistory(-1)}><${Icon} n="arrowLeft" s=${14}/></button>
              <button type="button" class="ag-rp-ib" disabled=${histIdx < 0 || histIdx >= history.length - 1} aria-label="İleri" title="İleri" onClick=${() => navHistory(1)}><${Icon} n="arrowRight" s=${14}/></button>
              <div class="ag-web-url">
                <${Icon} n="globe" s=${13}/>
                <input
                  type="url"
                  aria-label="Web adresi"
                  placeholder="https://... bir web sayfası aç"
                  value=${typedUrl}
                  onInput=${(e) => setTypedUrl(e.target.value)}
                />
              </div>
              <button type="submit" class="btn s" disabled=${busy}>${busy ? "…" : "Aç"}</button>
            </form>

            <div class="ag-web-subbar">
              <div class="ag-web-bookmarks" role="group" aria-label="Hızlı yer imleri">
                ${BOOKMARKS.map((b) => html`
                  <button key=${b.url} type="button" class="ag-web-chip" onClick=${() => loadPage(b.url)}>${b.label}</button>
                `)}
              </div>
              <div class="ag-web-bookmarks" role="group" aria-label="Görüntüleme modu">
                <button type="button" class="ag-web-chip" aria-pressed=${viewMode === "reader"} onClick=${() => { setViewMode("reader"); if (activeUrl) loadPage(activeUrl, false); }}>İnceleyici</button>
                <button type="button" class="ag-web-chip" aria-pressed=${viewMode === "embed"} onClick=${() => setViewMode("embed")}>Gömülü Web</button>
                ${viewMode === "embed" && html`
                  <button type="button" class="ag-web-chip" aria-pressed=${device === "mobile"} onClick=${() => setDevice((d) => d === "mobile" ? "desktop" : "mobile")}>${device === "mobile" ? "Mobil" : "Masaüstü"}</button>
                `}
              </div>
            </div>

            <div class="ag-web-stage">
              ${viewMode === "embed" ? html`
                <div class="ag-web-frame-wrap">
                  ${activeUrl ? html`
                    <iframe
                      class=${"ag-web-frame" + (device === "mobile" ? " mobile" : "")}
                      src=${activeUrl}
                      title="Sağ panel canlı web görünümü"
                      sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                      referrerPolicy="no-referrer"
                    ></iframe>
                  ` : html`
                    <div class="ag-reader-card" style=${{ marginTop: 24, maxWidth: 420 }}>
                      <h3>Canlı Web Paneli</h3>
                      <p>Yukarıdaki adres çubuğuna bir URL yazın veya hızlı yer imlerinden birini seçin. Sağ panelde ChatGPT/Antigravity gibi sohbetten kopmadan sayfayı inceleyebilirsiniz.</p>
                    </div>
                  `}
                </div>
                ${activeUrl && html`
                  <div class="ag-web-hint">
                    <span>Site gömülmeyi engelliyorsa İnceleyici moduna geçin.</span>
                    <a href=${activeUrl} target="_blank" rel="noopener noreferrer">Yeni sekmede aç ↗</a>
                  </div>
                `}
              ` : html`
                <div class="ag-reader-wrap">
                  ${error && html`<div class="ag-reader-card" role="alert"><h3>Bilgi</h3><p>${error}</p></div>`}
                  ${busy && html`<div class="ag-reader-card" role="status"><h3>Sayfa inceleniyor…</h3><p>${activeUrl} içeriği ve bileşen yapısı çıkarılıyor.</p></div>`}
                  ${!busy && !pageData && !error && html`
                    <div class="ag-reader-card">
                      <h3>Web Referans & Canlı İnceleyici</h3>
                      <p>Herhangi bir web sayfasını açın; başlıklarını, içeriğini ve tasarım dilini çıkarıp tek tıkla sohbet ya da Stüdyo istemine referans olarak aktarın.</p>
                    </div>
                  `}
                  ${pageData && html`
                    <div class="ag-reader-card">
                      <h3>${pageData.title || activeUrl}</h3>
                      <p>${pageData.description || activeUrl}</p>
                      <div class="ag-reader-actions">
                        <button type="button" class="btn s" onClick=${() => sendWebPrompt("adapt")}>Projeme uyarla</button>
                        <button type="button" class="btn g s" onClick=${() => sendWebPrompt("design")}>Tasarımı incele</button>
                        <button type="button" class="btn g s" onClick=${() => sendWebPrompt("summary")}>Özetle</button>
                      </div>
                    </div>
                    ${sections.slice(0, 12).map((sec, idx) => {
                      const on = selectedIdx.includes(idx);
                      return html`
                        <button
                          key=${idx}
                          type="button"
                          class="ag-reader-sec"
                          aria-pressed=${on}
                          onClick=${() => setSelectedIdx((prev) => on ? prev.filter((x) => x !== idx) : [...prev, idx].slice(-6))}
                        >
                          <b>${sec.heading || "Bölüm " + (idx + 1)}</b>
                          <small>${sec.text || ""}</small>
                        </button>
                      `;
                    })}
                  `}
                </div>
              `}
            </div>
          `}

          ${tab === "templates" && html`
            <div class="ag-tpl-filters">
              <input
                type="search"
                class="ag-tpl-search"
                aria-label="50 şablon içinde ara"
                placeholder="Sektör, uygulama adı veya beceri ara…"
                value=${tplQuery}
                onInput=${(e) => setTplQuery(e.target.value)}
              />
              <div class="ag-web-bookmarks" role="group" aria-label="Sektör filtresi">
                ${catalog50.SECTORS.map((s) => html`
                  <button key=${s.id} type="button" class="ag-web-chip" aria-pressed=${tplSector === s.id} onClick=${() => setTplSector(s.id)}>${s.label}</button>
                `)}
              </div>
            </div>
            <div class="ag-web-stage">
              <div class="ag-tpl-grid">
                ${filteredTemplates.map((t) => html`
                  <article key=${t.id} class="ag-tpl-card">
                    <div class="ag-tpl-shot" style=${{ background: `linear-gradient(135deg, ${t.palette.bg}, ${t.palette.surface})` }}>
                      <div class="ag-tpl-phone" style=${{ background: t.palette.surface, color: t.palette.ink }}>
                        <div class="ag-tpl-top">
                          <span>${t.title.split(" ")[0]}</span>
                          <span style=${{ color: t.palette.primary }}>●</span>
                        </div>
                        <div class="ag-tpl-metric">${t.metric}</div>
                        <div class="ag-tpl-pills">
                          ${t.screens.map((sc, idx) => html`
                            <span key=${sc} style=${idx === 0 ? { background: t.palette.primary, color: "#ffffff" } : { background: t.palette.bg, color: t.palette.ink }}>${sc}</span>
                          `)}
                        </div>
                      </div>
                    </div>
                    <div class="ag-tpl-meta">
                      <div class="ag-tpl-head">
                        <b>${t.title}</b>
                        <small>${t.sectorLabel}</small>
                      </div>
                      <p class="ag-tpl-sub">${t.subtitle}</p>
                      <div class="ag-tpl-skills">
                        ${t.skills.map((sk) => html`<span key=${sk}>${sk}</span>`)}
                      </div>
                      <button type="button" class="ag-tpl-btn" onClick=${() => { onSendPrompt?.(t.prompt); onClose(); }}>Şablonu Hazırla</button>
                    </div>
                  </article>
                `)}
              </div>
            </div>
          `}

          ${tab === "workspace" && html`
            <div class="ag-rp-scroll">
              <div class="ag-reader-card">
                <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <h3>Canlı Çalışma & Dallar</h3>
                  <span class="ag-state-pill" data-state=${context?.busy ? "running" : context?.title ? "active" : "idle"}>
                    <i class="ag-state-dot" aria-hidden="true"></i>
                    ${context?.busy ? "Çalışıyor" : context?.title ? "Aktif" : "Pasif"}
                  </span>
                </div>
                <p>Sağ panel açıkken sol ve orta çalışma alanı aktif kalır; dalları, önizlemeyi ve üretimi eşzamanlı yönetebilirsiniz.</p>
              </div>
              <table class="ag-rp-table" aria-label="Çalışma ve dal özeti">
                <tbody>
                  <tr><th>Görünüm</th><td>${context?.view || "Çalışma Alanı"}</td></tr>
                  <tr><th>Proje</th><td>${context?.title || "Yeni Taslak"}</td></tr>
                  <tr><th>Aktif Dal</th><td>${context?.branch || "main (varsayılan)"}</td></tr>
                  <tr><th>GitHub</th><td>${auth?.user?.github ? "@" + auth.user.github : "Bağlı değil"}</td></tr>
                </tbody>
              </table>
              <div class="ag-reader-actions">
                <button type="button" class="btn s" onClick=${() => { go?.("studio"); setTimeout(() => document.querySelector(".wh-branch")?.click(), 120); }}>Dalları Aç</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("studio"); }}>Stüdyo</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("baglantilar"); }}>Bağlantılar</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("modeller"); }}>Modeller</button>
              </div>
              <div class="ag-reader-card">
                <h3>Durum ve İkon Anlamları</h3>
                <div class="ag-legend-grid">
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="running"><i class="ag-state-dot"></i>Çalışıyor</span><span>Canlı üretim</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="active"><i class="ag-state-dot"></i>Aktif</span><span>Açık oturum</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="done"><i class="ag-state-dot"></i>Bitti</span><span>Hazır çıktı</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="waiting"><i class="ag-state-dot"></i>Bekliyor</span><span>Onay gerek</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="failed"><i class="ag-state-dot"></i>Hata</span><span>Müdahale</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="idle"><i class="ag-state-dot"></i>Pasif</span><span>Beklemede</span></div>
                </div>
              </div>
            </div>
          `}

          ${tab === "commands" && html`
            <div class="ag-rp-scroll">
              <div class="ag-reader-card">
                <h3>Hızlı Eylemler (/ ve @)</h3>
                <p>Tıkladığınız eylem doğrudan aktif sohbet veya Stüdyo istemine aktarılır.</p>
              </div>
              <div class="ag-cmd-grid">
                ${QUICK_COMMANDS.map((item) => html`
                  <button
                    key=${item.cmd}
                    type="button"
                    class="ag-cmd-item"
                    onClick=${() => { onSendPrompt?.(item.text); onClose(); }}
                  >
                    <span>
                      <b>${item.title}</b>
                      <small>${item.desc}</small>
                    </span>
                    <code>${item.cmd}</code>
                  </button>
                `)}
              </div>
            </div>
          `}
        </div>
      </aside>
    `;
  }

  return { RightWebPanel };
};
