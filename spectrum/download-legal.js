/* Gitmapp in-app Download Center, GDPR/KVKK Export, Account Deletion & Content Reporting */
window.GitmappDownloadLegal = function ({ React, html, Icon, api, API, toast, copyText }) {
  const { useState, useEffect, useRef, useLayoutEffect } = React;

  function detectClientPlatform() {
    const ua = navigator.userAgent || "";
    if (/android/i.test(ua)) return "android";
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "ios";
    return "desktop";
  }

  function fmtSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB";
  }

  function DownloadCenterPage({ auth, installed, installApp, go }) {
    const [meta, setMeta] = useState(null);
    const [loading, setLoading] = useState(true);
    const platform = detectClientPlatform();
    const apiBase = String(API || "https://api.gitmapp.com").replace(/\/+$/, "");

    useEffect(() => {
      let alive = true;
      api("GET", "/api/app/download/meta")
        .then((d) => { if (alive) setMeta(d); })
        .catch(() => {})
        .finally(() => { if (alive) setLoading(false); });
      return () => { alive = false; };
    }, []);

    const p = meta?.platforms || {};
    const apkUrl = p.androidApk?.url || (apiBase + "/api/app/download/gitmapp-android.apk");
    const iosUrl = p.iosProfile?.url || (apiBase + "/api/app/download/gitmapp-ios.mobileconfig");
    const zipUrl = p.storeBundle?.url || (apiBase + "/api/app/download/gitmapp-store-bundle.zip");

    const copySha = (hash, label) => {
      if (!hash) return;
      copyText ? copyText(hash, toast, label + " SHA-256 kopyalandı") : navigator.clipboard?.writeText(hash);
    };

    const shareDownloadLink = async () => {
      const shareUrl = location.origin + "/indir/";
      try {
        if (navigator.share) {
          await navigator.share({ title: "Gitmapp Uygulamasını İndir", text: "Gitmapp Android, iOS ve Masaüstü indirme sayfası", url: shareUrl });
          return;
        }
        if (copyText) copyText(shareUrl, toast, "İndirme sayfası bağlantısı kopyalandı");
      } catch {}
    };

    return html`<section class="gm-dl-page" aria-labelledby="gm-dl-title">
      <div class="gm-dl-hero">
        <div class="gm-dl-hero-brand">
          <img src="pwa/icon-192.png?v=corp3" width="60" height="60" alt="Gitmapp uygulama simgesi"/>
          <div>
            <h1 id="gm-dl-title">Gitmapp Uygulamasını İndir</h1>
            <p>${meta ? `Sürüm v${meta.version} · Paket ${meta.packageId} · ` : ""}${platform === "android" ? "Android cihaz algılandı" : platform === "ios" ? "iPhone / iPad algılandı" : "Masaüstü cihaz algılandı"}. İstediğin platformdan tek dokunuşla kur.</p>
          </div>
        </div>
        <div class="gm-dl-hero-actions">
          ${!installed ? html`<button type="button" class="btn" onClick=${() => {
            if (window.__gmInstallPrompt || window.GMD?.installEvt) installApp?.();
            else toast?.(/iPad|iPhone|iPod/.test(navigator.userAgent) ? "Safari’de Paylaş → Ana Ekrana Ekle seç veya iOS Profilini indir." : "Tarayıcı menüsünden “Uygulamayı yükle”yi seçebilir veya doğrudan kurulum paketini indirebilirsin.");
          }}><${Icon} n="download" s=${15}/> Tarayıcıdan Kur (PWA)</button>` : html`<span class="gm-dl-pill ok"><${Icon} n="check" s=${13}/> Tam ekran uygulama kurulu</span>`}
          <button type="button" class="btn g" onClick=${shareDownloadLink}><${Icon} n="share" s=${15}/> Bağlantıyı Paylaş</button>
          <a class="btn g" href="indir/" target="_blank" rel="noopener"><${Icon} n="arrow" s=${14}/> Web İndirme Sayfası</a>
        </div>
      </div>

      <div class="gm-dl-grid">
        <article class=${"gm-dl-card" + (platform === "android" ? " is-recommended" : "")}>
          <div class="gm-dl-card-head">
            <h2><${Icon} n="phone" s=${18}/> Android Uygulaması (APK)</h2>
            <span class="gm-dl-pill ok">${p.androidApk?.signing || "APK v2 İmzalı"}</span>
          </div>
          <p>Android 7.0+ cihazlar için imzalı doğrudan kurulum paketi (<code>com.gitmapp.studio</code>). Sesli Oti görüşmeleri ve dosya yükleme desteklidir.</p>
          ${p.androidApk?.sha256 && html`<div class="gm-dl-hash">
            <span>SHA-256:</span><code>${p.androidApk.sha256}</code>
            <button type="button" class="btn g s" onClick=${() => copySha(p.androidApk.sha256, "Android APK")}>Kopyala</button>
          </div>`}
          <div class="gm-dl-acts">
            <a class="btn s" href=${apkUrl} download><${Icon} n="download" s=${14}/> Android APK İndir</a>
            ${p.androidApk?.bytes && html`<span class="gm-dl-pill">${fmtSize(p.androidApk.bytes)}</span>`}
            ${loading && html`<span class="gm-dl-pill">Boyut yükleniyor…</span>`}
          </div>
        </article>

        <article class=${"gm-dl-card" + (platform === "ios" ? " is-recommended" : "")}>
          <div class="gm-dl-card-head">
            <h2><${Icon} n="device" s=${18}/> iPhone &amp; iPad Uygulaması</h2>
            <span class="gm-dl-pill ok">iOS 16+ · Tam Ekran</span>
          </div>
          <p>Apple WebClip profili ile ana ekrana tam ekran kur veya Safari’de <b>Paylaş › Ana Ekrana Ekle</b> adımlarını izle. iOS 16.4+ üzerinde bildirim destekler.</p>
          ${p.iosProfile?.sha256 && html`<div class="gm-dl-hash">
            <span>SHA-256:</span><code>${p.iosProfile.sha256}</code>
            <button type="button" class="btn g s" onClick=${() => copySha(p.iosProfile.sha256, "iOS Profili")}>Kopyala</button>
          </div>`}
          <div class="gm-dl-acts">
            <a class="btn s" href=${iosUrl} download><${Icon} n="download" s=${14}/> iOS Profili İndir</a>
            <button type="button" class="btn g s" onClick=${() => dispatchEvent(new Event("gm:ios-install"))}>Safari Kurulum Rehberi</button>
          </div>
        </article>

        <article class=${"gm-dl-card" + (platform === "desktop" ? " is-recommended" : "")}>
          <div class="gm-dl-card-head">
            <h2><${Icon} n="laptop" s=${18}/> Masaüstü Uygulaması (PWA)</h2>
            <span class="gm-dl-pill">macOS · Windows · Linux</span>
          </div>
          <p>Chrome, Edge, Brave veya macOS Safari 17+ ile adres çubuğundaki <b>Yükle / Dock’a Ekle</b> düğmesinden bağımsız pencere olarak kur.</p>
          <div class="gm-dl-acts">
            <button type="button" class="btn s" onClick=${() => {
              if (window.__gmInstallPrompt || window.GMD?.installEvt) installApp?.();
              else toast?.("Adres çubuğunun sağındaki Yükle simgesinden (⊕) veya tarayıcı menüsünden kurabilirsin.");
            }}><${Icon} n="download" s=${14}/> ${installed ? "Kurulu" : "Masaüstüne Kur"}</button>
            <button type="button" class="btn g s" onClick=${() => go?.("studio")}>Stüdyoya Geç</button>
          </div>
        </article>

        <article class="gm-dl-card">
          <div class="gm-dl-card-head">
            <h2><${Icon} n="package" s=${18}/> Mağaza Paketi (Google Play &amp; App Store)</h2>
            <span class="gm-dl-pill">Capacitor 6 ZIP</span>
          </div>
          <p>Android Studio (AAB) ve Xcode (IPA) üzerinden mağaza yayını almak isteyen ekipler için tam ikon, izin ve yapılandırma paketi.</p>
          ${p.storeBundle?.sha256 && html`<div class="gm-dl-hash">
            <span>SHA-256:</span><code>${p.storeBundle.sha256}</code>
            <button type="button" class="btn g s" onClick=${() => copySha(p.storeBundle.sha256, "Mağaza Paketi")}>Kopyala</button>
          </div>`}
          <div class="gm-dl-acts">
            <a class="btn s" href=${zipUrl} download><${Icon} n="download" s=${14}/> Mağaza Paketi (.zip)</a>
            ${p.storeBundle?.bytes && html`<span class="gm-dl-pill">${fmtSize(p.storeBundle.bytes)}</span>`}
          </div>
        </article>
      </div>

      <div class="gm-dl-legal-bar">
        <span>Uluslararası standartlar: GDPR · 6698 KVKK · EU AI Act · App Store &amp; Google Play</span>
        <nav class="gm-dl-legal-links" aria-label="Yasal belgeler">
          <a href="yasal/#gizlilik" target="_blank" rel="noopener">Gizlilik Politikası</a>
          <a href="yasal/#kvkk" target="_blank" rel="noopener">KVKK</a>
          <a href="yasal/#kullanim-kosullari" target="_blank" rel="noopener">Kullanım Koşulları</a>
          <a href="yasal/#mesafeli-satis" target="_blank" rel="noopener">İade Koşulları</a>
          <a href="yasal/#hesap-silme" target="_blank" rel="noopener">Hesap Silme</a>
          <a href="kurumsal/" target="_blank" rel="noopener">Kurumsal Site</a>
        </nav>
      </div>
    </section>`;
  }

  function AccountDeletionDialog({ open, close, auth, toast }) {
    const dlgRef = useRef(null);
    const [pw, setPw] = useState("");
    const [confirmPhrase, setConfirmPhrase] = useState("");
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");
    const [modePhrase, setModePhrase] = useState(false);

    useLayoutEffect(() => {
      const d = dlgRef.current;
      if (!d) return;
      if (open && !d.open) d.showModal();
      else if (!open && d.open) d.close();
    }, [open]);

    useEffect(() => {
      if (open) { setErr(""); setPw(""); setConfirmPhrase(""); setModePhrase(false); }
    }, [open]);

    if (!open) return html`<dialog ref=${dlgRef} class="gm-legal-dialog" hidden/>`;

    const isOAuthOnly = !!(auth?.user && (auth.user.google || auth.user.github));

    async function submit(e) {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setErr("");
      try {
        const body = (!modePhrase && pw) ? { password: pw, reason } : { password: pw, confirm: confirmPhrase, reason };
        await api("DELETE", "/api/me", body);
        auth?.logout?.();
        toast?.("Hesabın ve kişisel verilerin kalıcı olarak silindi.");
        close?.();
      } catch (ex) {
        if (/şifre/i.test(ex.message) && isOAuthOnly && !modePhrase) setModePhrase(true);
        setErr(ex.message || "Hesap silinemedi.");
      } finally {
        setBusy(false);
      }
    }

    return html`<dialog ref=${dlgRef} class="gm-legal-dialog" aria-labelledby="gm-del-title" onCancel=${(e) => { e.preventDefault(); if (!busy) close?.(); }} onKeyDown=${(e) => e.stopPropagation()}>
      <form class="gm-legal-dlg-in" onSubmit=${submit}>
        <div class="gm-legal-dlg-head">
          <h2 id="gm-del-title">Hesabımı kalıcı olarak sil</h2>
          <button type="button" class="ib sm" aria-label="Kapat" disabled=${busy} onClick=${close}><${Icon} n="x" s=${16}/></button>
        </div>
        <div class="gm-legal-warn-box">
          <strong>Bu işlem geri alınamaz.</strong><br/>
          Profilin, projelerin, taslakların, kişisel Dot asistanların, API anahtarların ve kullanım günlüklerin anında silinir. Yasal zorunluluk gereği ödenmiş fatura kayıtları kişisel kimlikten arındırılarak (<code>user_id = NULL</code>) anonim muhasebe kaydı olarak saklanır.
        </div>
        ${!modePhrase && html`<label>Mevcut şifren (parolasız Google/GitHub hesabındaysan boş bırak)
          <input class="in" type="password" autocomplete="current-password" aria-label="Mevcut şifren" placeholder="Şifren" value=${pw} onInput=${(e) => setPw(e.target.value)}/>
        </label>`}
        ${(modePhrase || !pw) && html`<label>Onay ifadesi (parolasız hesaplar için <code>HESABIMI SIL</code> yaz)
          <input class="in" type="text" aria-label="Hesap silme onay ifadesi" placeholder="HESABIMI SIL" value=${confirmPhrase} onInput=${(e) => setConfirmPhrase(e.target.value)}/>
        </label>`}
        <label>Ayrılma nedenin (isteğe bağlı)
          <input class="in" type="text" maxlength="200" aria-label="Ayrılma nedenin" placeholder="Kısa bir not bırakabilirsin…" value=${reason} onInput=${(e) => setReason(e.target.value)}/>
        </label>
        ${err && html`<p class="gm-legal-err" role="alert">${err}</p>`}
        <div class="gm-legal-dlg-acts">
          <button type="button" class="btn g" autofocus disabled=${busy} onClick=${close}>Vazgeç</button>
          <button type="submit" class="btn danger" disabled=${busy || (!pw && !confirmPhrase.trim())}>
            ${busy ? "Siliniyor…" : "Hesabımı Kalıcı Sil"}
          </button>
        </div>
      </form>
    </dialog>`;
  }

  function ContentReportDialog({ open, close, initialTarget = null, auth, toast }) {
    const dlgRef = useRef(null);
    const [category, setCategory] = useState("ai_harmful");
    const [details, setDetails] = useState("");
    const [email, setEmail] = useState(() => auth?.user?.email || "");
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState("");

    useLayoutEffect(() => {
      const d = dlgRef.current;
      if (!d) return;
      if (open && !d.open) d.showModal();
      else if (!open && d.open) d.close();
    }, [open]);

    useEffect(() => {
      if (open) { setErr(""); if (auth?.user?.email && !email) setEmail(auth.user.email); }
    }, [open]);

    if (!open) return html`<dialog ref=${dlgRef} class="gm-legal-dialog" hidden/>`;

    async function submit(e) {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      setErr("");
      try {
        const res = await api("POST", "/api/legal/report", {
          category,
          targetType: initialTarget?.targetType || "other",
          targetId: initialTarget?.targetId || "",
          details,
          email: email.trim() || undefined,
        });
        toast?.(`Bildiriminiz alındı (${res.reportId}). İnceleme ekibimiz değerlendirecektir.`);
        setDetails("");
        close?.();
      } catch (ex) {
        setErr(ex.message || "Bildirim gönderilemedi.");
      } finally {
        setBusy(false);
      }
    }

    return html`<dialog ref=${dlgRef} class="gm-legal-dialog" aria-labelledby="gm-rpt-title" onCancel=${(e) => { e.preventDefault(); if (!busy) close?.(); }} onKeyDown=${(e) => e.stopPropagation()}>
      <form class="gm-legal-dlg-in" onSubmit=${submit}>
        <div class="gm-legal-dlg-head">
          <h2 id="gm-rpt-title">Uygunsuz içerik veya ihlal bildir</h2>
          <button type="button" class="ib sm" aria-label="Kapat" disabled=${busy} onClick=${close}><${Icon} n="x" s=${16}/></button>
        </div>
        <p class="sub" style=${{ margin: 0 }}>${initialTarget?.targetTitle ? `Hedef: ${initialTarget.targetTitle}` : "Zararlı yapay zekâ çıktısı, telif ihlali, gizlilik veya güvenlik ihlali bildirebilirsiniz."}</p>
        <label>Kategori
          <select class="in" aria-label="Bildirim kategorisi" value=${category} onChange=${(e) => setCategory(e.target.value)}>
            <option value="ai_harmful">Zararlı / hatalı yapay zekâ çıktısı</option>
            <option value="store_abuse">Uygunsuz mağaza uygulaması / dolandırıcılık</option>
            <option value="copyright">Telif hakkı / marka ihlali</option>
            <option value="privacy">Kişisel veri / KVKK / GDPR ihlali</option>
            <option value="security">Güvenlik açığı veya kötüye kullanım</option>
            <option value="other">Diğer</option>
          </select>
        </label>
        <label>Açıklama (en az 10 karakter)
          <textarea class="in" rows="4" aria-label="İhlal açıklaması" required minLength="10" maxLength="2000" placeholder="Lütfen sorunu açıkça tarif edin…" value=${details} onInput=${(e) => setDetails(e.target.value)}></textarea>
        </label>
        <label>İletişim e-postan (isteğe bağlı)
          <input class="in" type="email" aria-label="İletişim e-postan" placeholder="ornek@alanadi.com" value=${email} onInput=${(e) => setEmail(e.target.value)}/>
        </label>
        ${err && html`<p class="gm-legal-err" role="alert">${err}</p>`}
        <div class="gm-legal-dlg-acts">
          <button type="button" class="btn g" disabled=${busy} onClick=${close}>Vazgeç</button>
          <button type="submit" class="btn" disabled=${busy || details.trim().length < 10}>${busy ? "Gönderiliyor…" : "Bildirimi Gönder"}</button>
        </div>
      </form>
    </dialog>`;
  }

  function AdminComplianceReports({ toast }) {
    const [reports, setReports] = useState([]);
    const [statusFilter, setStatusFilter] = useState("");
    const [loading, setLoading] = useState(true);
    const [err, setErr] = useState("");
    const [notes, setNotes] = useState({});
    const [busyId, setBusyId] = useState("");

    const catLabels = {
      ai_harmful: "Zararlı / Hatalı AI Çıktısı",
      store_abuse: "Mağaza İhlali / Kötüye Kullanım",
      copyright: "Telif / Marka İhlali",
      privacy: "Gizlilik / KVKK / GDPR",
      security: "Güvenlik Bildirimi",
      other: "Diğer",
    };
    const stLabels = {
      acik: "Açık",
      inceleniyor: "İnceleniyor",
      cozuldu: "Çözüldü",
      reddedildi: "Reddedildi",
    };

    const loadReports = async (filterVal = statusFilter) => {
      setLoading(true);
      setErr("");
      try {
        const qs = filterVal ? "?status=" + encodeURIComponent(filterVal) : "";
        const res = await api("GET", "/api/admin/compliance/reports" + qs);
        setReports(Array.isArray(res.reports) ? res.reports : []);
      } catch (ex) {
        setErr(ex.message || "Bildirimler yüklenemedi.");
      } finally {
        setLoading(false);
      }
    };

    useEffect(() => {
      loadReports(statusFilter);
    }, [statusFilter]);

    const updateStatus = async (r, nextStatus) => {
      if (busyId) return;
      setBusyId(r.id);
      try {
        const resolutionNote = (notes[r.id] ?? r.resolution_note ?? "").trim();
        await api("PATCH", "/api/admin/compliance/reports/" + encodeURIComponent(r.id), {
          status: nextStatus,
          resolutionNote,
        });
        toast?.(`Bildirim ${stLabels[nextStatus] || nextStatus} olarak güncellendi.`);
        await loadReports(statusFilter);
      } catch (ex) {
        toast?.(ex.message || "Bildirim güncellenemedi.");
      } finally {
        setBusyId("");
      }
    };

    const openCount = reports.filter((r) => r.status === "acik").length;
    const reviewingCount = reports.filter((r) => r.status === "inceleniyor").length;

    return html`<section class="box gm-comp-panel" aria-labelledby="gm-comp-title">
      <div class="gm-comp-head">
        <div>
          <h2 id="gm-comp-title">İçerik ve Yasal Bildirimler</h2>
          <p class="sub">Kullanıcıların bildirdiği zararlı yapay zekâ çıktısı, telif, gizlilik veya mağaza ihlallerini inceleyip karara bağlayın.</p>
        </div>
        <div class="gm-comp-stats">
          <span class="gm-dl-pill">Açık: ${openCount}</span>
          <span class="gm-dl-pill">İnceleniyor: ${reviewingCount}</span>
          <span class="gm-dl-pill">Listelenen: ${reports.length}</span>
          <button type="button" class="btn g s" disabled=${loading} onClick=${() => loadReports(statusFilter)}><${Icon} n="refresh" s=${14}/> Yenile</button>
        </div>
      </div>

      <div class="gm-comp-filters" role="group" aria-label="Bildirim durumu süzgeci">
        ${[["", "Tümü"], ["acik", "Açık"], ["inceleniyor", "İnceleniyor"], ["cozuldu", "Çözüldü"], ["reddedildi", "Reddedildi"]].map(([k, lbl]) =>
          html`<button key=${k} type="button" class=${"btn s" + (statusFilter === k ? "" : " g")} aria-pressed=${statusFilter === k} onClick=${() => setStatusFilter(k)}>${lbl}</button>`
        )}
      </div>

      ${err && html`<p class="gm-legal-err" role="alert">${err}</p>`}

      ${loading && !reports.length
        ? html`<p class="sub" role="status">Bildirimler yükleniyor…</p>`
        : !reports.length
          ? html`<div class="empty">Bu süzgeçte içerik veya yasal bildirim yok.</div>`
          : html`<div class="gm-comp-list">
              ${reports.map((r) => html`<article key=${r.id} class="gm-comp-item">
                <div class="gm-comp-item-top">
                  <div class="gm-comp-badges">
                    <span class="tag">${r.id}</span>
                    <b>${catLabels[r.category] || r.category}</b>
                    <span class=${"gm-dl-pill" + (r.status === "cozuldu" ? " ok" : "")}>${stLabels[r.status] || r.status}</span>
                  </div>
                  <small class="gm-comp-meta">
                    ${r.target_type ? `${r.target_type}${r.target_id ? " · " + r.target_id : ""} · ` : ""}
                    ${r.reporter_email || r.user_id || "Anonim"} · ${r.created || ""}
                  </small>
                </div>
                <p class="gm-comp-details">${r.details}</p>
                ${r.resolution_note && html`<p class="gm-comp-note-saved">Kayıtlı inceleme notu: ${r.resolution_note}</p>`}
                <div class="gm-comp-actions">
                  <input class="in" type="text" aria-label=${r.id + " için inceleme notu"} placeholder="İnceleme notu (isteğe bağlı)" value=${notes[r.id] ?? (r.resolution_note || "")} onInput=${(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}/>
                  <button type="button" class="btn g s" disabled=${busyId === r.id} onClick=${() => updateStatus(r, "inceleniyor")}>İnceleniyor</button>
                  <button type="button" class="btn s" disabled=${busyId === r.id} onClick=${() => updateStatus(r, "cozuldu")}>Çözüldü</button>
                  <button type="button" class="btn g s" disabled=${busyId === r.id} onClick=${() => updateStatus(r, "reddedildi")}>Reddedildi</button>
                </div>
              </article>`)}
            </div>`}
    </section>`;
  }

  return { DownloadCenterPage, AccountDeletionDialog, ContentReportDialog, AdminComplianceReports };
};
