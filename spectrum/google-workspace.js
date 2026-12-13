(function (global) {
  "use strict";

  const PRODUCTS = [
    { id: "drive", label: "Google Drive", icon: "drive" },
    { id: "sheets", label: "Google Sheets", icon: "table" },
    { id: "gmail", label: "Gmail", icon: "mail" },
    { id: "calendar", label: "Google Takvim", icon: "calendar" }
  ];

  global.GitmappGoogleWorkspace = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useCallback } = React;

    function WorkspaceCore({
      auth,
      onUseText,
      currentHtml = "",
      currentTitle = "",
      returnTo = "baglantilar",
      onOpenPicker = null,
      showExport = false,
      compact = false
    }) {
      const [status, setStatus] = useState(null);
      const [loading, setLoading] = useState(false);
      const [busy, setBusy] = useState("");
      const [selectedProducts, setSelectedProducts] = useState(["drive", "sheets", "gmail", "calendar"]);
      const [tab, setTab] = useState("drive");
      const [query, setQuery] = useState("");
      const [files, setFiles] = useState([]);
      const [sheetPreview, setSheetPreview] = useState(null);
      const [events, setEvents] = useState([]);
      const [evTitle, setEvTitle] = useState("");
      const [evStart, setEvStart] = useState("");
      const [evEnd, setEvEnd] = useState("");
      const [exportName, setExportName] = useState((currentTitle || "gitmapp-projesi").slice(0, 80) + ".html");
      const [exportedLink, setExportedLink] = useState("");
      const [err, setErr] = useState("");

      const loadStatus = useCallback(async () => {
        if (!auth?.user) { setStatus(null); return; }
        setLoading(true);
        setErr("");
        try {
          const s = await api("GET", "/api/me/google/status");
          setStatus(s);
        } catch (e) {
          setErr(e?.message || "Google Workspace durumu okunamadı.");
        } finally {
          setLoading(false);
        }
      }, [auth?.user?.id]);

      useEffect(() => { loadStatus(); }, [loadStatus]);
      useEffect(() => {
        if (currentTitle) setExportName((currentTitle || "gitmapp-projesi").slice(0, 80) + ".html");
      }, [currentTitle]);

      const loadDriveFiles = useCallback(async (type = "all", q = query) => {
        if (!auth?.user || !status?.connected) return;
        setBusy("drive");
        setErr("");
        try {
          const res = await api("GET", `/api/me/google/drive/files?type=${encodeURIComponent(type)}&q=${encodeURIComponent(q)}`);
          setFiles(res?.files || []);
        } catch (e) {
          setErr(e?.message || "Drive dosyaları alınamadı.");
        } finally {
          setBusy("");
        }
      }, [auth?.user?.id, status?.connected, query]);

      const loadCalendarEvents = useCallback(async () => {
        if (!auth?.user || !status?.connected || !status?.products?.calendar) return;
        setBusy("calendar");
        setErr("");
        try {
          const res = await api("GET", "/api/me/google/calendar/events");
          setEvents(res?.events || []);
        } catch (e) {
          setErr(e?.message || "Takvim etkinlikleri alınamadı.");
        } finally {
          setBusy("");
        }
      }, [auth?.user?.id, status?.connected, status?.products?.calendar]);

      useEffect(() => {
        if (!status?.connected) return;
        if (tab === "drive" && status.products?.drive) loadDriveFiles("all", "");
        else if (tab === "sheets" && status.products?.drive) loadDriveFiles("sheet", "");
        else if (tab === "calendar" && status.products?.calendar) loadCalendarEvents();
      }, [status?.connected, tab]);

      const toggleProduct = (id) => {
        setSelectedProducts(prev => prev.includes(id)
          ? (prev.length > 1 ? prev.filter(x => x !== id) : prev)
          : [...prev, id]);
      };

      const startConnect = async () => {
        setBusy("connect");
        setErr("");
        try {
          const res = await api("POST", "/api/me/google/connect", {
            products: selectedProducts,
            returnTo
          });
          if (res?.url) location.assign(res.url);
        } catch (e) {
          setErr(e?.message || "Google Workspace bağlantısı başlatılamadı.");
        } finally {
          setBusy("");
        }
      };

      const disconnect = async () => {
        setBusy("disconnect");
        try {
          await api("DELETE", "/api/me/google/disconnect");
          toast?.("Google Workspace bağlantısı kaldırıldı.");
          setFiles([]);
          setSheetPreview(null);
          setEvents([]);
          await loadStatus();
        } catch (e) {
          setErr(e?.message || "Bağlantı kesilemedi.");
        } finally {
          setBusy("");
        }
      };

      const importDriveFile = async (file) => {
        setBusy("file:" + file.id);
        setErr("");
        try {
          const res = await api("GET", `/api/me/google/drive/files/${encodeURIComponent(file.id)}/content`);
          const snippet = String(res?.content || "").slice(0, 5000);
          const text = `Google Drive dosyası "${res?.name || file.name}":\n${snippet}`;
          if (onUseText) await onUseText(text);
          toast?.(`${res?.name || file.name} Stüdyo'ya aktarıldı ✓`);
        } catch (e) {
          setErr(e?.message || "Dosya içeriği okunamadı.");
        } finally {
          setBusy("");
        }
      };

      const previewSheet = async (file) => {
        setBusy("sheet:" + file.id);
        setErr("");
        try {
          const res = await api("GET", `/api/me/google/sheets/${encodeURIComponent(file.id)}/preview`);
          setSheetPreview(res);
        } catch (e) {
          setErr(e?.message || "E-Tablo önizlemesi alınamadı.");
        } finally {
          setBusy("");
        }
      };

      const buildFromSheet = async () => {
        if (!sheetPreview) return;
        const prompt = `${sheetPreview.studioSchemaHint}\n\nBu tablo yapısına uygun, arama, filtreleme ve düzenleme destekli modern bir uygulama oluştur.`;
        if (onUseText) await onUseText(prompt);
        toast?.("Tablo şeması Stüdyo'ya aktarıldı ✓");
      };

      const createCalendarEvent = async (e) => {
        e.preventDefault();
        if (!evTitle.trim() || !evStart || !evEnd) return;
        setBusy("cal-add");
        setErr("");
        try {
          await api("POST", "/api/me/google/calendar/events", {
            summary: evTitle.trim(),
            start: new Date(evStart).toISOString(),
            end: new Date(evEnd).toISOString()
          });
          toast?.("Google Takvim etkinliği eklendi ✓");
          setEvTitle("");
          await loadCalendarEvents();
        } catch (e2) {
          setErr(e2?.message || "Etkinlik oluşturulamadı.");
        } finally {
          setBusy("");
        }
      };

      const exportToDrive = async (e) => {
        e.preventDefault();
        if (!currentHtml || !exportName.trim()) return;
        setBusy("export");
        setErr("");
        setExportedLink("");
        try {
          const res = await api("POST", "/api/me/google/drive/export", {
            name: exportName.trim(),
            mimeType: "text/html",
            content: currentHtml
          });
          setExportedLink(res?.webViewLink || "");
          toast?.("Proje Google Drive'a kaydedildi ✓");
        } catch (e2) {
          setErr(e2?.message || "Google Drive'a aktarılamadı.");
        } finally {
          setBusy("");
        }
      };

      if (!auth?.user) {
        return html`<section class="gws-card" aria-label="Google Workspace Merkezi">
          <div class="gws-head">
            <div class="gws-title-wrap">
              <span class="gws-badge-icon"><${Icon} n="globe" s=${20}/></span>
              <div><h2>Google Workspace Hub</h2><p>Gmail, Drive, Sheets ve Takvim verilerini uygulama geliştirirken doğrudan kullan.</p></div>
            </div>
          </div>
          <p class="sub">Google ürünlerine erişmek için hesabına giriş yap.</p>
        </section>`;
      }

      const isConfigured = status?.configured !== false;
      const connected = !!status?.connected;

      return html`<section class="gws-card" aria-label="Google Workspace Merkezi">
        <div class="gws-head">
          <div class="gws-title-wrap">
            <span class="gws-badge-icon"><${Icon} n="globe" s=${20}/></span>
            <div>
              <h2>Google Workspace Hub</h2>
              <p>${connected
                ? `Bağlı hesap: ${status.email || "Google hesabı"} · Seçtiğin Google ürünlerinden veri alıp Stüdyo'da kullan.`
                : "Tek tıkla Drive, Sheets, Gmail ve Takvim izinlerini bağla; verilerinden doğrudan uygulama üret."}</p>
            </div>
          </div>
          <div class="gws-actions">
            ${onOpenPicker && html`<button type="button" class="btn g s" onClick=${onOpenPicker}>Google Picker ile seç</button>`}
            ${connected && html`<button type="button" class="btn g s" disabled=${busy === "disconnect"} onClick=${disconnect}>Bağlantıyı kes</button>`}
          </div>
        </div>

        ${loading && html`<p class="sub" role="status">Google Workspace durumu denetleniyor…</p>`}

        ${status && !isConfigured && html`<div class="gws-notice" role="status">
          <span>Google OAuth istemcisi bu sunucuda henüz yapılandırılmadı. Yönetici kurulumu sonrası tüm Google ürünleri aktifleşir.</span>
          ${auth?.user?.admin && html`<button type="button" class="btn s" onClick=${() => go?.("google-ayar")}>Kurulumu Yap</button>`}
        </div>`}

        <div class="gws-scopes" role="group" aria-label="Google Workspace ürün izinleri">
          ${PRODUCTS.map(p => {
            const granted = !!status?.products?.[p.id];
            const active = selectedProducts.includes(p.id);
            return html`<button type="button" key=${p.id} class=${"gws-scope-pill" + (active ? " on" : "")} aria-pressed=${active} onClick=${() => toggleProduct(p.id)}>
              <${Icon} n=${p.icon} s=${15}/>
              <span>${p.label}</span>
              ${granted && html`<small>İzinli</small>`}
            </button>`;
          })}
          <button type="button" class="btn s" disabled=${busy === "connect" || !isConfigured} onClick=${startConnect}>
            <${Icon} n="plug" s=${14}/>
            ${busy === "connect" ? "Yönlendiriliyor…" : connected ? "İzinleri Güncelle / Yenile" : "Google Workspace'i Bağla"}
          </button>
        </div>

        ${err && html`<p role="alert" style=${{ color: "#f87171", margin: 0, fontSize: "0.86rem" }}>${err}</p>`}

        ${connected && html`<div>
          <div class="gws-tabs" role="tablist" aria-label="Google Workspace ürünleri">
            <button type="button" role="tab" aria-selected=${tab === "drive"} class=${"gws-tab" + (tab === "drive" ? " on" : "")} onClick=${() => setTab("drive")}><${Icon} n="drive" s=${14}/> Drive & Dokümanlar</button>
            <button type="button" role="tab" aria-selected=${tab === "sheets"} class=${"gws-tab" + (tab === "sheets" ? " on" : "")} onClick=${() => setTab("sheets")}><${Icon} n="table" s=${14}/> Google Sheets</button>
            <button type="button" role="tab" aria-selected=${tab === "calendar"} class=${"gws-tab" + (tab === "calendar" ? " on" : "")} onClick=${() => setTab("calendar")}><${Icon} n="calendar" s=${14}/> Takvim</button>
            ${showExport && currentHtml && html`<button type="button" role="tab" aria-selected=${tab === "export"} class=${"gws-tab" + (tab === "export" ? " on" : "")} onClick=${() => setTab("export")}><${Icon} n="upload" s=${14}/> Drive'a Aktar</button>`}
            <button type="button" role="tab" aria-selected=${tab === "gmail"} class=${"gws-tab" + (tab === "gmail" ? " on" : "")} onClick=${() => setTab("gmail")}><${Icon} n="mail" s=${14}/> Gmail</button>
          </div>

          ${(tab === "drive" || tab === "sheets") && html`<div style=${{ marginTop: "12px", display: "grid", gap: "10px" }}>
            <div class="gws-search-row">
              <input class="in" type="search" aria-label="Drive dosyalarında ara" value=${query} onInput=${e => setQuery(e.target.value)} placeholder=${tab === "sheets" ? "E-Tablo adına göre ara…" : "Doküman veya dosya ara…"} />
              <button type="button" class="btn s" disabled=${busy === "drive"} onClick=${() => loadDriveFiles(tab === "sheets" ? "sheet" : "all", query)}>
                ${busy === "drive" ? "Aranıyor…" : "Dosyaları Getir"}
              </button>
            </div>
            ${!status.products?.drive && html`<p class="sub">Drive listeleme için yukarıdan Google Drive iznini seçip izinleri güncelle.</p>`}
            ${files.length > 0 ? html`<ul class="gws-list">
              ${files.slice(0, compact ? 6 : 12).map(f => html`<li key=${f.id} class="gws-item">
                <div class="gws-item-meta">
                  <b>${f.name}</b>
                  <small>${f.mimeType?.replace("application/vnd.google-apps.", "Google ") || "Dosya"}</small>
                </div>
                <div class="gws-actions">
                  ${(tab === "sheets" || f.mimeType === "application/vnd.google-apps.spreadsheet") && html`
                    <button type="button" class="btn g s" disabled=${busy === "sheet:" + f.id} onClick=${() => previewSheet(f)}>
                      ${busy === "sheet:" + f.id ? "Okunuyor…" : "Şemayı İncele"}
                    </button>
                  `}
                  <button type="button" class="btn s" disabled=${busy === "file:" + f.id} onClick=${() => importDriveFile(f)}>
                    ${busy === "file:" + f.id ? "Aktarılıyor…" : "Stüdyo'ya Aktar"}
                  </button>
                </div>
              </li>`)}
            </ul>` : status.products?.drive && busy !== "drive" && html`<p class="sub">Eşleşen Drive dosyası bulunamadı.</p>`}

            ${sheetPreview && html`<div class="gws-sheet-box">
              <div class="gws-head">
                <div><strong>${sheetPreview.title}</strong><small style=${{ display: "block", color: "var(--fg2)" }}>${(sheetPreview.headers || []).length} sütun · ${(sheetPreview.rows || []).length} örnek satır</small></div>
                <button type="button" class="btn s" onClick=${buildFromSheet}><${Icon} n="sparkles" s=${14}/> Bu Tablodan Uygulama Üret</button>
              </div>
              ${(sheetPreview.headers || []).length > 0 && html`<table class="gws-sheet-table">
                <thead><tr>${sheetPreview.headers.slice(0, 6).map((h, i) => html`<th key=${i}>${h}</th>`)}</tr></thead>
                <tbody>${(sheetPreview.rows || []).slice(0, 5).map((r, ri) => html`<tr key=${ri}>${sheetPreview.headers.slice(0, 6).map((_, ci) => html`<td key=${ci}>${r[ci] || ""}</td>`)}</tr>`)}</tbody>
              </table>`}
            </div>`}
          </div>`}

          ${tab === "calendar" && html`<div style=${{ marginTop: "12px", display: "grid", gap: "12px" }}>
            ${!status.products?.calendar ? html`<p class="sub">Takvim için yukarıdan Google Takvim iznini seçip izinleri güncelle.</p>` : html`
              <form class="gws-cal-form" onSubmit=${createCalendarEvent}>
                <input class="in" aria-label="Etkinlik başlığı" required placeholder="Yeni etkinlik başlığı" value=${evTitle} onInput=${e => setEvTitle(e.target.value)} />
                <input class="in" type="datetime-local" aria-label="Başlangıç zamanı" required value=${evStart} onInput=${e => setEvStart(e.target.value)} />
                <input class="in" type="datetime-local" aria-label="Bitiş zamanı" required value=${evEnd} onInput=${e => setEvEnd(e.target.value)} />
                <button type="submit" class="btn s" disabled=${busy === "cal-add"}>${busy === "cal-add" ? "Ekleniyor…" : "Takvime Ekle"}</button>
              </form>
              <div class="gws-actions">
                <button type="button" class="btn g s" disabled=${busy === "calendar"} onClick=${loadCalendarEvents}>
                  <${Icon} n="refresh" s=${14}/> ${busy === "calendar" ? "Yükleniyor…" : "Yaklaşan Etkinlikleri Yenile"}
                </button>
              </div>
              ${events.length > 0 ? html`<ul class="gws-list">
                ${events.slice(0, 8).map(ev => html`<li key=${ev.id} class="gws-item">
                  <div class="gws-item-meta">
                    <b>${ev.summary}</b>
                    <small>${ev.start}${ev.location ? " · " + ev.location : ""}</small>
                  </div>
                  ${onUseText && html`<button type="button" class="btn g s" onClick=${() => onUseText(`Takvim etkinliği "${ev.summary}" (${ev.start}) için plan/uygulama oluştur:`)}>Stüdyo'ya Al</button>`}
                </li>`)}
              </ul>` : html`<p class="sub">Önümüzdeki 14 gün için etkinlik bulunamadı.</p>`}
            `}
          </div>`}

          ${tab === "export" && showExport && currentHtml && html`<form class="gws-export-box" onSubmit=${exportToDrive} style=${{ marginTop: "12px" }}>
            <label style=${{ fontSize: "0.86rem", fontWeight: 600 }}>Drive dosya adı</label>
            <input class="in" aria-label="Drive'a aktarılacak dosya adı" required value=${exportName} onInput=${e => setExportName(e.target.value)} />
            <div class="gws-actions">
              <button type="submit" class="btn s" disabled=${busy === "export"}>${busy === "export" ? "Kaydediliyor…" : "Projeyi Google Drive'a Kaydet"}</button>
              ${exportedLink && html`<a class="btn g s" href=${exportedLink} target="_blank" rel="noopener noreferrer">Drive'da Aç</a>`}
            </div>
          </form>`}

          ${tab === "gmail" && html`<div class="gws-notice" style=${{ marginTop: "12px" }}>
            <span>${status.products?.gmail ? `Gmail bağlantın (${status.email || "aktif"}) Posta Kutusu ile senkronize.` : "Gmail izinleri için yukarıdan Gmail kutucuğunu seçip izinleri güncelle."}</span>
            <button type="button" class="btn s" onClick=${() => go?.("posta")}><${Icon} n="mail" s=${14}/> Posta Kutusunu Aç</button>
          </div>`}
        </div>`}
      </section>`;
    }

    function GoogleWorkspacePanel({ auth, onPrompt, go, onOpenDrivePicker }) {
      return html`<${WorkspaceCore}
        auth=${auth}
        returnTo="baglantilar"
        go=${go}
        onOpenPicker=${onOpenDrivePicker}
        onUseText=${async text => {
          if (typeof onPrompt === "function") await onPrompt(text);
          else go?.("studio", { prompt: text });
        }}
      />`;
    }

    function StudioGoogleDrawer({ open, close, onInsert, currentHtml = "", currentTitle = "", auth, go, onOpenPickerFallback }) {
      useEffect(() => {
        if (!open) return;
        const onKey = e => { if (e.key === "Escape") close?.(); };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
      }, [open, close]);

      if (!open) return null;
      return html`<div class="gws-drawer-backdrop" onClick=${e => { if (e.target === e.currentTarget) close?.(); }}>
        <div class="gws-drawer" role="dialog" aria-modal="true" aria-label="Google Workspace Stüdyo Araçları">
          <div class="gws-head">
            <div class="gws-title-wrap">
              <span class="gws-badge-icon"><${Icon} n="drive" s=${20}/></span>
              <div><h2>Stüdyo · Google Workspace</h2><p>Drive dokümanı veya Sheets şemasını istemine ekle ya da ürettiğin projeyi Drive'a kaydet.</p></div>
            </div>
            <button type="button" class="ib" aria-label="Google Workspace penceresini kapat" onClick=${close}><${Icon} n="x" s=${17}/></button>
          </div>
          <${WorkspaceCore}
            auth=${auth}
            returnTo="studio"
            go=${v => { close?.(); go?.(v); }}
            currentHtml=${currentHtml}
            currentTitle=${currentTitle}
            showExport=${true}
            compact=${true}
            onOpenPicker=${onOpenPickerFallback ? () => { close?.(); onOpenPickerFallback(); } : null}
            onUseText=${async text => {
              await onInsert?.(text);
              close?.();
            }}
          />
        </div>
      </div>`;
    }

    return { GoogleWorkspacePanel, StudioGoogleDrawer };
  };
})(window);
