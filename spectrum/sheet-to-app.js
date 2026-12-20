/* Excel (.xlsx), CSV/TSV ve Google E-Tablo'dan 0 kredili çalışan uygulama oluşturma penceresi. */
window.GitmappSheetToApp = function ({ React, html, Icon, api, toast }) {
  const { useState, useRef } = React;

  const SAMPLE_CSV = [
    "Müşteri;E-posta;Telefon;Tutar (TL);Durum;Tarih",
    "Kuzey Mimarlık;selin@kuzeymimarlik.com.tr;0532 100 20 30;18.500,00;Teklif Verildi;2026-12-10",
    "Boğaziçi Teknik;murat@bogaziciteknik.com.tr;0533 210 30 40;42.000,00;Kazanıldı;2026-12-12",
    "Atlas Danışmanlık;derya@atlasdanismanlik.com.tr;0535 320 40 50;12.750,50;Görüşülüyor;2026-12-14",
    "Marmara Medikal;emre@marmaramedikal.com.tr;0542 430 50 60;29.400,00;Kazanıldı;2026-12-16",
    "Ege Lojistik;zeynep@egelojistik.com.tr;0555 540 60 70;9.800,00;Beklemede;2026-12-18"
  ].join("\n");

  const TYPE_OPTIONS = [
    ["text", "Metin"],
    ["currency", "Para (₺)"],
    ["number", "Sayı"],
    ["date", "Tarih"],
    ["status", "Durum / Kategori"],
    ["email", "E-posta"],
    ["phone", "Telefon"],
    ["url", "Bağlantı"],
    ["boolean", "Evet / Hayır"]
  ];

  function SheetToAppModal({ open, onClose, onCreated }) {
    const fileRef = useRef(null);
    const [step, setStep] = useState("source");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const [fileName, setFileName] = useState("");
    const [csvText, setCsvText] = useState("");
    const [xlsxBase64, setXlsxBase64] = useState("");
    const [googleSheetUrl, setGoogleSheetUrl] = useState("");
    const [title, setTitle] = useState("Müşteri ve Satış Takip");
    const [requireAuth, setRequireAuth] = useState(true);
    const [analysis, setAnalysis] = useState(null);
    const [columns, setColumns] = useState([]);

    if (!open) return null;

    function resetSource(kind) {
      if (kind !== "xlsx") setXlsxBase64("");
      if (kind !== "csv") setCsvText("");
      if (kind !== "gsheet") setGoogleSheetUrl("");
    }

    function buildPayload(includeColumns = false) {
      return {
        fileName: fileName || undefined,
        title: title.trim() || undefined,
        requireAuth,
        ...(xlsxBase64 ? { xlsxBase64 } : googleSheetUrl.trim() ? { googleSheetUrl: googleSheetUrl.trim() } : { csvText }),
        ...(includeColumns ? { columns: columns.map((c, index) => ({ index, key: c.key, label: c.label, type: c.type })) } : {})
      };
    }

    async function runAnalyze(overridePayload) {
      setErr("");
      setBusy(true);
      try {
        const res = await api("POST", "/api/studio/sheet-app/analyze", overridePayload || buildPayload(false));
        setAnalysis(res);
        setColumns((res.columns || []).map((c, i) => ({ ...c, index: i })));
        if (res.title) setTitle(res.title);
        setStep("schema");
      } catch (e) {
        setErr(e?.message || "Tablo çözümlenemedi.");
      } finally {
        setBusy(false);
      }
    }

    async function runGenerate() {
      setErr("");
      setBusy(true);
      try {
        const res = await api("POST", "/api/studio/sheet-app/generate", buildPayload(true));
        if (!res?.html) throw new Error("Uygulama kodu üretilemedi.");
        onCreated?.(res);
      } catch (e) {
        setErr(e?.message || "Uygulama oluşturulamadı.");
      } finally {
        setBusy(false);
      }
    }

    function handleFile(event) {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        setErr("Dosya boyutu en fazla 2 MB olabilir.");
        return;
      }
      setErr("");
      setFileName(file.name);
      const cleanTitle = file.name.replace(/\.(?:csv|tsv|xlsx)$/i, "").replace(/[_-]+/g, " ").trim();
      if (cleanTitle) setTitle(cleanTitle);
      const isXlsx = /\.xlsx$/i.test(file.name);
      const reader = new FileReader();
      reader.onload = () => {
        const val = String(reader.result || "");
        if (isXlsx) {
          resetSource("xlsx");
          setXlsxBase64(val);
          void runAnalyze({ fileName: file.name, title: cleanTitle || undefined, requireAuth, xlsxBase64: val });
        } else {
          resetSource("csv");
          setCsvText(val);
          void runAnalyze({ fileName: file.name, title: cleanTitle || undefined, requireAuth, csvText: val });
        }
      };
      reader.onerror = () => setErr("Dosya okunamadı.");
      if (isXlsx) reader.readAsDataURL(file);
      else reader.readAsText(file, "utf-8");
    }

    function loadSample() {
      resetSource("csv");
      setFileName("ornek-satis-takip.csv");
      setTitle("Satış ve Teklif Takibi");
      setCsvText(SAMPLE_CSV);
      void runAnalyze({ fileName: "ornek-satis-takip.csv", title: "Satış ve Teklif Takibi", requireAuth, csvText: SAMPLE_CSV });
    }

    function updateCol(idx, patch) {
      setColumns(prev => prev.map((c, i) => i === idx ? { ...c, ...patch } : c));
    }

    const canAnalyze = Boolean(xlsxBase64 || csvText.trim() || googleSheetUrl.trim());
    const portal = node => window.ReactDOM?.createPortal ? window.ReactDOM.createPortal(node, document.body) : node;

    return portal(html`<div class="s2a-backdrop" role="presentation" onClick=${e => { if (e.target === e.currentTarget && !busy) onClose?.(); }}>
      <section class="s2a-modal" role="dialog" aria-modal="true" aria-label="Tablodan çalışan uygulama oluştur" onKeyDown=${e => { if (e.key === "Escape" && !busy) onClose?.(); }}>
        <header class="s2a-head">
          <div class="s2a-title">
            <span class="s2a-ico" aria-hidden="true"><${Icon} n="grid" s=${18}/></span>
            <div>
              <h2>Tablodan Çalışan Uygulama</h2>
              <p>Excel (.xlsx), CSV/TSV veya Google E-Tablo’yu 0 krediyle tam çalışan panele çevir.</p>
            </div>
          </div>
          <button type="button" class="s2a-close" aria-label="Pencereyi kapat" disabled=${busy} onClick=${onClose}><${Icon} n="x" s=${16}/></button>
        </header>

        <div class="s2a-steps" aria-label="Adımlar">
          <button type="button" class="s2a-step" aria-current=${step === "source" ? "step" : undefined} onClick=${() => setStep("source")}>1. Kaynak</button>
          <button type="button" class="s2a-step" aria-current=${step === "schema" ? "step" : undefined} disabled=${!analysis} onClick=${() => analysis && setStep("schema")}>2. Sütunlar ve Ayarlar</button>
          <span class="s2a-zero">0 kredi</span>
        </div>

        <div class="s2a-body">
          ${step === "source" && html`
            <div class="s2a-drop">
              <input ref=${fileRef} type="file" accept=".csv,.tsv,.xlsx,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden aria-label="Excel veya CSV dosyası seç" onChange=${handleFile}/>
              <div class="s2a-drop-actions">
                <button type="button" class="s2a-btn s2a-btn-primary" disabled=${busy} onClick=${() => fileRef.current?.click()}><${Icon} n="upload" s=${15}/><span>Dosya yükle (.xlsx / .csv)</span></button>
                <button type="button" class="s2a-btn" disabled=${busy} onClick=${loadSample}><${Icon} n="sparkles" s=${15}/><span>Örnek Satış Tablosu Yükle</span></button>
              </div>
              <small>${fileName ? "Seçili dosya: " + fileName : "Maksimum 2 MB · Türkçe noktalı virgül (;) ve UTF-8 BOM desteklenir."}</small>
            </div>

            <label class="s2a-field">
              <span>Google E-Tablo bağlantısı (herkese açık)</span>
              <div class="s2a-inline">
                <input type="url" aria-label="Google E-Tablo bağlantısı" placeholder="https://docs.google.com/spreadsheets/d/..." value=${googleSheetUrl}
                  onInput=${e => { setGoogleSheetUrl(e.target.value); if (e.target.value.trim()) { setCsvText(""); setXlsxBase64(""); setFileName(""); } }}/>
                <button type="button" class="s2a-btn" disabled=${busy || !googleSheetUrl.trim()} onClick=${() => runAnalyze()}>Tabloyu Çözümle</button>
              </div>
            </label>

            <label class="s2a-field">
              <span>veya CSV / TSV metnini yapıştır</span>
              <textarea rows="5" aria-label="CSV veya TSV metni" placeholder="Ad;Tutar;Durum&#10;Örnek Firma;12.500,00;Teklif Verildi" value=${csvText}
                onInput=${e => { setCsvText(e.target.value); if (e.target.value.trim()) { setXlsxBase64(""); setGoogleSheetUrl(""); } }}></textarea>
            </label>
          `}

          ${step === "schema" && analysis && html`
            <div class="s2a-settings">
              <label class="s2a-field">
                <span>Uygulama adı</span>
                <input type="text" aria-label="Uygulama adı" maxLength=${80} value=${title} onInput=${e => setTitle(e.target.value)}/>
              </label>
              <label class="s2a-check">
                <input type="checkbox" aria-label="Yetkili giriş ve satır izolasyonu" checked=${requireAuth} onChange=${e => setRequireAuth(e.target.checked)}/>
                <span>Yetkili giriş + satır izolasyonu (GitmappAuth · privateCollection)</span>
              </label>
            </div>

            <div class="s2a-summary">
              <span>${analysis.rowCount} satır okundu${analysis.totalRows > analysis.rowCount ? " (toplam " + analysis.totalRows + ")" : ""}</span>
              <span>${columns.length} sütun</span>
              <span>Koleksiyon: <code>${requireAuth ? "my_" : ""}${String(analysis.collectionName || "kayitlar").replace(/^(?:my_|private_)/i, "")}</code></span>
            </div>

            <div class="s2a-cols" role="group" aria-label="Algılanan sütunlar">
              ${columns.map((col, idx) => html`<div class="s2a-col-row" key=${col.key + ":" + idx}>
                <input type="text" aria-label=${"Sütun adı: " + col.label} value=${col.label} maxLength=${48} onInput=${e => updateCol(idx, { label: e.target.value })}/>
                <select aria-label=${"Sütun tipi: " + col.label} value=${col.type} onChange=${e => updateCol(idx, { type: e.target.value })}>
                  ${TYPE_OPTIONS.map(([val, label]) => html`<option key=${val} value=${val}>${label}</option>`)}
                </select>
              </div>`)}
            </div>

            ${Array.isArray(analysis.previewRows) && analysis.previewRows.length > 0 && html`
              <div class="s2a-preview-wrap">
                <table class="s2a-preview">
                  <thead><tr>${columns.map(c => html`<th key=${c.key}>${c.label}</th>`)}</tr></thead>
                  <tbody>
                    ${analysis.previewRows.slice(0, 5).map((r, ri) => html`<tr key=${ri}>${columns.map(c => html`<td key=${c.key}>${String(r[c.key] ?? "—")}</td>`)}</tr>`)}
                  </tbody>
                </table>
              </div>`}
          `}

          ${err && html`<p class="s2a-err" role="alert">${err}</p>`}
        </div>

        <footer class="s2a-foot">
          <button type="button" class="s2a-btn" disabled=${busy} onClick=${step === "schema" ? () => setStep("source") : onClose}>${step === "schema" ? "Geri" : "Vazgeç"}</button>
          ${step === "source"
            ? html`<button type="button" class="s2a-btn s2a-btn-primary" disabled=${busy || !canAnalyze} onClick=${() => runAnalyze()}>${busy ? "Çözümleniyor…" : "Tabloyu Çözümle"}</button>`
            : html`<button type="button" class="s2a-btn s2a-btn-primary" disabled=${busy || !columns.length} onClick=${runGenerate}>${busy ? "Oluşturuluyor…" : "Uygulamayı Oluştur (0 kredi)"}</button>`}
        </footer>
      </section>
    </div>`);
  }

  return { SheetToAppModal };
};
