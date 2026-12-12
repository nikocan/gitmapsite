(function (global) {
  "use strict";

  const FOLDERS = [
    ["ozet", "Gelen Kutusu"],
    ["okunmamis", "Okunmamış"],
    ["acil", "Acil"],
    ["onemli", "Önemli"],
    ["gonderilenler", "Gönderilenler"],
    ["taslaklar", "Taslaklar"],
    ["arsiv", "Arşiv"]
  ];

  function relDate(ts) {
    if (!ts) return "";
    const diff = Date.now() - Number(ts);
    if (diff < 60000) return "şimdi";
    if (diff < 3600000) return Math.floor(diff / 60000) + " dk";
    if (diff < 86400000) return Math.floor(diff / 3600000) + " sa";
    return new Date(ts).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  }

  global.GitmappMailInbox = function ({ React, html, Icon, api, toast, go }) {
    const { useState, useEffect, useCallback } = React;

    function MailInboxPage({ auth, openAuth, go: navGo }) {
      const navigate = navGo || go;
      const [status, setStatus] = useState(null);
      const [folder, setFolder] = useState("ozet");
      const [accountFilter, setAccountFilter] = useState("");
      const [query, setQuery] = useState("");
      const [messages, setMessages] = useState([]);
      const [drafts, setDrafts] = useState([]);
      const [briefingText, setBriefingText] = useState("");
      const [activeId, setActiveId] = useState("");
      const [activeMsg, setActiveMsg] = useState(null);
      const [aiSuggestion, setAiSuggestion] = useState({ id: "", summary: "", reply: "" });
      const [loading, setLoading] = useState(false);
      const [syncing, setSyncing] = useState(false);
      const [setupOpen, setSetupOpen] = useState(false);
      const [composeOpen, setComposeOpen] = useState(false);
      const [err, setErr] = useState("");

      // IMAP form state
      const [presetId, setPresetId] = useState("hostinger");
      const [email, setEmail] = useState("");
      const [pass, setPass] = useState("");
      const [label, setLabel] = useState("");
      const [imapHost, setImapHost] = useState("imap.hostinger.com");
      const [imapPort, setImapPort] = useState("993");
      const [smtpHost, setSmtpHost] = useState("smtp.hostinger.com");
      const [smtpPort, setSmtpPort] = useState("465");
      const [testState, setTestState] = useState("");
      const [savingAcc, setSavingAcc] = useState(false);

      // Compose / Draft form
      const [toAddr, setToAddr] = useState("");
      const [subj, setSubj] = useState("");
      const [bodyText, setBodyText] = useState("");
      const [replyToId, setReplyToId] = useState("");
      const [draftBusy, setDraftBusy] = useState(false);

      const loadAll = useCallback(async (curFolder = folder, curAcc = accountFilter, curQ = query) => {
        if (!auth?.user) return;
        setLoading(true);
        setErr("");
        try {
          const [st, dRes, inb] = await Promise.all([
            api("GET", "/api/me/mail/status"),
            api("GET", "/api/me/mail/drafts"),
            curFolder === "taslaklar"
              ? Promise.resolve(null)
              : api("GET", `/api/me/mail/inbox?folder=${encodeURIComponent(curFolder)}&accountId=${encodeURIComponent(curAcc)}&q=${encodeURIComponent(curQ)}`)
          ]);
          setStatus(st);
          setDrafts(dRes?.drafts || []);
          if (st?.accounts?.length === 0) setSetupOpen(true);
          if (inb) {
            setMessages(inb.messages || []);
            setBriefingText(inb.briefing || "");
          }
        } catch (e) {
          setErr(e?.message || "Posta kutusu yüklenemedi.");
        } finally {
          setLoading(false);
        }
      }, [auth?.user?.id, folder, accountFilter, query]);

      useEffect(() => { loadAll(); }, [loadAll]);

      const applyPreset = (p) => {
        setPresetId(p.id);
        setImapHost(p.imapHost || "");
        setImapPort(String(p.imapPort || 993));
        setSmtpHost(p.smtpHost || "");
        setSmtpPort(String(p.smtpPort || 465));
        setTestState("");
      };

      const startGmailOAuth = async () => {
        try {
          const res = await api("POST", "/api/me/mail/gmail/authorize", { returnTo: "posta" });
          if (res?.url) location.assign(res.url);
        } catch (e) {
          toast?.(e?.message || "Gmail OAuth başlatılamadı.");
        }
      };

      const testImap = async () => {
        setTestState("testing");
        setErr("");
        try {
          await api("POST", "/api/me/mail/test", {
            preset: presetId,
            email: email.trim(),
            pass,
            imapHost: imapHost.trim(),
            imapPort: Number(imapPort) || 993,
            smtpHost: smtpHost.trim(),
            smtpPort: Number(smtpPort) || 465
          });
          setTestState("ok");
          toast?.("IMAP bağlantısı doğrulandı ✓");
        } catch (e) {
          setTestState("error");
          setErr(e?.message || "Bağlantı testi başarısız.");
        }
      };

      const connectImap = async (e) => {
        e.preventDefault();
        setSavingAcc(true);
        setErr("");
        try {
          await api("POST", "/api/me/mail/connect/imap", {
            preset: presetId,
            email: email.trim(),
            pass,
            label: label.trim() || undefined,
            imapHost: imapHost.trim(),
            imapPort: Number(imapPort) || 993,
            smtpHost: smtpHost.trim(),
            smtpPort: Number(smtpPort) || 465
          });
          toast?.("Posta hesabı bağlandı ✓");
          setPass("");
          setSetupOpen(false);
          await loadAll();
        } catch (e2) {
          setErr(e2?.message || "Hesap kaydedilemedi.");
        } finally {
          setSavingAcc(false);
        }
      };

      const connectSavedConfig = async (cfg) => {
        setSavingAcc(true);
        try {
          await api("POST", "/api/me/mail/connect/imap", { configId: cfg.id });
          toast?.(`${cfg.label || cfg.smtp_user} eklendi ✓`);
          setSetupOpen(false);
          await loadAll();
        } catch (e) {
          toast?.(e?.message || "Kayıtlı yapılandırma bağlanamadı.");
        } finally {
          setSavingAcc(false);
        }
      };

      const removeAccount = async (acc) => {
        try {
          await api("DELETE", `/api/me/mail/accounts/${encodeURIComponent(acc.id)}`);
          toast?.("Posta hesabı kaldırıldı.");
          if (accountFilter === acc.id) setAccountFilter("");
          await loadAll();
        } catch (e) {
          toast?.(e?.message || "Hesap kaldırılamadı.");
        }
      };

      const syncNow = async () => {
        if (syncing) return;
        setSyncing(true);
        setErr("");
        try {
          const res = await api("POST", "/api/me/mail/sync", accountFilter ? { accountId: accountFilter } : {});
          const okCount = (res?.synced || []).filter(x => x.ok).length;
          toast?.(`${okCount} posta hesabı eşitlendi ✓`);
          await loadAll();
        } catch (e) {
          setErr(e?.message || "Eşitleme başarısız.");
        } finally {
          setSyncing(false);
        }
      };

      const openMessage = async (msg) => {
        setActiveId(msg.id);
        setActiveMsg(msg);
        try {
          const res = await api("GET", `/api/me/mail/messages/${encodeURIComponent(msg.id)}`);
          if (res?.message) {
            setActiveMsg(res.message);
            setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, unread: false } : m));
          }
        } catch (e) {
          toast?.(e?.message || "Posta içeriği açılamadı.");
        }
      };

      const toggleUnread = async (msg) => {
        try {
          const next = !msg.unread;
          const res = await api("PATCH", `/api/me/mail/messages/${encodeURIComponent(msg.id)}`, { unread: next });
          if (res?.message) setActiveMsg(res.message);
          setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, unread: next } : m));
        } catch (e) {
          toast?.(e?.message || "Güncellenemedi.");
        }
      };

      const toggleArchive = async (msg) => {
        try {
          const next = !msg.archived;
          await api("PATCH", `/api/me/mail/messages/${encodeURIComponent(msg.id)}`, { archived: next });
          toast?.(next ? "Arşivlendi" : "Arşivden çıkarıldı");
          setActiveId("");
          setActiveMsg(null);
          await loadAll();
        } catch (e) {
          toast?.(e?.message || "Arşivlenemedi.");
        }
      };

      const summarizeMsg = async (msg) => {
        setAiSuggestion({ id: msg.id, summary: "Özetleniyor…", reply: "" });
        try {
          const res = await api("POST", `/api/me/mail/messages/${encodeURIComponent(msg.id)}/summarize`, {});
          setAiSuggestion({
            id: msg.id,
            summary: res?.summary || msg.summary || "",
            reply: res?.suggestedReply || ""
          });
          if (res?.message) setActiveMsg(res.message);
        } catch (e) {
          setAiSuggestion({ id: msg.id, summary: e?.message || "Özet oluşturulamadı.", reply: "" });
        }
      };

      const openReplyComposer = (msg, presetReply = "") => {
        setToAddr((msg.from.match(/<([^>]+)>/)?.[1] || msg.from).trim());
        setSubj(/^re:/i.test(msg.subject) ? msg.subject : "Re: " + msg.subject);
        setBodyText(presetReply || "");
        setReplyToId(msg.id);
        setComposeOpen(true);
      };

      const saveDraft = async (e) => {
        e.preventDefault();
        setDraftBusy(true);
        try {
          await api("POST", "/api/me/mail/drafts", {
            to: toAddr.trim(),
            subject: subj.trim(),
            body: bodyText.trim(),
            replyToId,
            accountId: accountFilter || undefined
          });
          toast?.("Yanıt taslağı oluşturuldu (onayınla gönderilir).");
          setComposeOpen(false);
          setFolder("taslaklar");
          await loadAll("taslaklar", accountFilter, query);
        } catch (e2) {
          toast?.(e2?.message || "Taslak kaydedilemedi.");
        } finally {
          setDraftBusy(false);
        }
      };

      const sendDraft = async (draft) => {
        setDraftBusy(true);
        try {
          await api("POST", `/api/me/mail/drafts/${encodeURIComponent(draft.id)}/send`, {});
          toast?.("E-posta gönderildi ✓");
          await loadAll();
        } catch (e) {
          toast?.(e?.message || "Gönderim başarısız.");
        } finally {
          setDraftBusy(false);
        }
      };

      const deleteDraft = async (draft) => {
        try {
          await api("DELETE", `/api/me/mail/drafts/${encodeURIComponent(draft.id)}`);
          toast?.("Taslak silindi.");
          await loadAll();
        } catch (e) {
          toast?.(e?.message || "Silinemedi.");
        }
      };

      if (!auth?.user) {
        return html`<div class="mail-page">
          <section class="mail-top">
            <div>
              <h1>Posta Kutusu</h1>
              <p>Gmail ve IMAP/SMTP (Hostinger, Outlook, iCloud, özel alan adı) hesaplarını tanımla ve e-postalarını uygulama içinden güvenle oku.</p>
            </div>
            <button type="button" class="btn" onClick=${() => openAuth?.("posta")}>Giriş yap ve Posta Bağla</button>
          </section>
        </div>`;
      }

      const presets = status?.presets || [];
      const curPreset = presets.find(p => p.id === presetId);
      const summary = status?.summary || { unread: 0, urgent: 0, important: 0, drafts: 0, accounts: 0 };

      return html`<div class="mail-page">
        <header class="mail-top">
          <div>
            <h1>Posta Kutusu</h1>
            <p>${briefingText || "E-postalarını tek merkezde topla, özetle ve fikre dönüştür."}</p>
          </div>
          <div class="mail-kpis">
            <span class="mail-kpi"><strong>${summary.accounts || 0}</strong>hesap</span>
            <span class="mail-kpi"><strong>${summary.unread || 0}</strong>okunmamış</span>
            <span class="mail-kpi"><strong>${summary.urgent || 0}</strong>acil</span>
            <button type="button" class="btn g s" onClick=${() => setSetupOpen(v => !v)}><${Icon} n="plug" s=${14}/> Hesap Ekle / Yönet</button>
            <button type="button" class="btn g s" onClick=${() => { setReplyToId(""); setToAddr(""); setSubj(""); setBodyText(""); setComposeOpen(v => !v); }}><${Icon} n="edit" s=${14}/> Yeni E-posta</button>
            <button type="button" class="btn s" disabled=${syncing || !(status?.accounts?.length)} onClick=${syncNow}><${Icon} n="refresh" s=${14}/> ${syncing ? "Eşitleniyor…" : "Eşitle"}</button>
          </div>
        </header>

        ${err && html`<p role="alert" style=${{ color: "#f87171", margin: 0 }}>${err}</p>`}

        ${setupOpen && html`<section class="mail-setup" aria-label="Posta hesabı tanımlama">
          <div class="mail-toolbar">
            <div>
              <h2 style=${{ margin: 0, fontSize: "1.02rem" }}>Posta Hesabı Bağla</h2>
              <small style=${{ color: "var(--fg2)" }}>Kimlik bilgilerin sunucuda AES-256-GCM ile şifreli saklanır.</small>
            </div>
            <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" class="btn s" onClick=${startGmailOAuth} disabled=${status && !status.gmailConfigured}>
                <${Icon} n="mail" s=${14}/> Gmail ile Bağlan (OAuth)
              </button>
              ${status && !status.gmailConfigured && auth?.user?.admin && html`
                <button type="button" class="btn g s" onClick=${() => navigate?.("google-ayar")}>Google OAuth Ayarla</button>
              `}
            </div>
          </div>

          ${presets.length > 0 && html`<div class="mail-presets" role="group" aria-label="Hazır e-posta sağlayıcıları">
            ${presets.map(p => html`
              <button type="button" key=${p.id} class=${"mail-preset-btn" + (presetId === p.id ? " on" : "")} onClick=${() => applyPreset(p)}>${p.label}</button>
            `)}
          </div>`}
          ${curPreset?.note && html`<p style=${{ margin: 0, fontSize: "0.82rem", color: "var(--fg2)" }}>${curPreset.note}</p>`}

          ${status?.savedConfigs?.length > 0 && html`<div style=${{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            <small style=${{ color: "var(--fg2)" }}>Kayıtlı SMTP ayarlarından aktar:</small>
            ${status.savedConfigs.map(c => html`
              <button type="button" key=${c.id} class="btn g s" disabled=${savingAcc} onClick=${() => connectSavedConfig(c)}>${c.label || c.smtp_user}</button>
            `)}
          </div>`}

          <form onSubmit=${connectImap} style=${{ display: "grid", gap: "10px" }}>
            <div class="mail-form-grid">
              <input class="in" type="email" aria-label="E-posta adresi" required placeholder="ad@alanadin.com" value=${email} onInput=${e => setEmail(e.target.value)} />
              <input class="in" type="password" aria-label="Posta şifresi veya uygulama şifresi" required autoComplete="off" placeholder="Şifre veya uygulama şifresi" value=${pass} onInput=${e => setPass(e.target.value)} />
              <input class="in" aria-label="Hesap etiketi" placeholder="Hesap adı (isteğe bağlı)" value=${label} onInput=${e => setLabel(e.target.value)} />
              <input class="in" aria-label="IMAP sunucusu" required placeholder="imap.ornek.com" value=${imapHost} onInput=${e => setImapHost(e.target.value)} />
              <input class="in" type="number" aria-label="IMAP portu" required placeholder="993" value=${imapPort} onInput=${e => setImapPort(e.target.value)} />
              <input class="in" aria-label="SMTP sunucusu" required placeholder="smtp.ornek.com" value=${smtpHost} onInput=${e => setSmtpHost(e.target.value)} />
              <input class="in" type="number" aria-label="SMTP portu" required placeholder="465" value=${smtpPort} onInput=${e => setSmtpPort(e.target.value)} />
            </div>
            <div style=${{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
              <button type="button" class="btn g s" disabled=${testState === "testing"} onClick=${testImap}>
                ${testState === "testing" ? "Test ediliyor…" : testState === "ok" ? "Bağlantı Hazır ✓" : "Bağlantıyı Test Et"}
              </button>
              <button type="submit" class="btn s" disabled=${savingAcc}>${savingAcc ? "Kaydediliyor…" : "Kaydet ve Bağla"}</button>
              <button type="button" class="btn g s" onClick=${() => setSetupOpen(false)}>Kapat</button>
            </div>
          </form>

          ${status?.accounts?.length > 0 && html`<div class="mail-accounts">
            ${status.accounts.map(acc => html`<div key=${acc.id} class="mail-acc-chip">
              <span class=${"mail-dot" + (acc.status === "error" ? " err" : "")}></span>
              <span><strong>${acc.label}</strong> (${acc.email})</span>
              <button type="button" class="ib" aria-label=${acc.email + " hesabını kaldır"} onClick=${() => removeAccount(acc)}><${Icon} n="trash" s=${14}/></button>
            </div>`)}
          </div>`}
        </section>`}

        ${composeOpen && html`<form class="mail-compose" onSubmit=${saveDraft} aria-label="Yeni e-posta taslağı">
          <div class="mail-toolbar">
            <h2 style=${{ margin: 0, fontSize: "1rem" }}>E-posta Taslağı Oluştur</h2>
            <button type="button" class="ib" aria-label="Taslak formunu kapat" onClick=${() => setComposeOpen(false)}><${Icon} n="x" s=${16}/></button>
          </div>
          <input class="in" type="email" aria-label="Alıcı e-posta adresi" required placeholder="alici@ornek.com" value=${toAddr} onInput=${e => setToAddr(e.target.value)} />
          <input class="in" aria-label="E-posta konusu" required placeholder="Konu" value=${subj} onInput=${e => setSubj(e.target.value)} />
          <textarea class="in" aria-label="E-posta metni" rows="5" required placeholder="Mesajını yaz…" value=${bodyText} onInput=${e => setBodyText(e.target.value)}></textarea>
          <div style=${{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="submit" class="btn s" disabled=${draftBusy}>${draftBusy ? "Kaydediliyor…" : "Onay Taslağına Kaydet"}</button>
            <button type="button" class="btn g s" onClick=${() => setComposeOpen(false)}>Vazgeç</button>
          </div>
        </form>`}

        <div class="mail-toolbar">
          <div class="mail-folders" role="tablist" aria-label="Posta klasörleri">
            ${FOLDERS.map(([id, name]) => html`
              <button type="button" key=${id} role="tab" aria-selected=${folder === id} class=${"mail-folder-btn" + (folder === id ? " on" : "")} onClick=${() => { setFolder(id); setActiveId(""); setActiveMsg(null); }}>${name}</button>
            `)}
          </div>
          <div class="mail-filters">
            <select class="in" aria-label="Posta hesabı filtresi" value=${accountFilter} onChange=${e => setAccountFilter(e.target.value)}>
              <option value="">Tüm hesaplar</option>
              ${(status?.accounts || []).map(a => html`<option key=${a.id} value=${a.id}>${a.label}</option>`)}
            </select>
            <input class="in" type="search" aria-label="E-postalarda ara" placeholder="Gönderen veya konu ara…" value=${query} onInput=${e => setQuery(e.target.value)} />
          </div>
        </div>

        ${folder === "taslaklar" ? html`<section class="mail-setup" aria-label="Onay bekleyen ve gönderilmiş taslaklar">
          ${drafts.length === 0 ? html`<p class="sub">Henüz taslak yok.</p>` : html`<ul class="mail-list">
            ${drafts.map(d => html`<li key=${d.id} class="gws-item">
              <div class="gws-item-meta">
                <b>${d.subject} → ${d.to}</b>
                <small>${d.status === "sent" ? "Gönderildi" : d.status === "error" ? "Hata: " + d.error : "Onay bekliyor"} · ${d.body.slice(0, 120)}</small>
              </div>
              <div class="gws-actions">
                ${d.status !== "sent" && html`<button type="button" class="btn s" disabled=${draftBusy} onClick=${() => sendDraft(d)}>Onayla ve Gönder</button>`}
                <button type="button" class="btn g s" onClick=${() => deleteDraft(d)}>Sil</button>
              </div>
            </li>`)}
          </ul>`}
        </section>` : html`<div class=${"mail-split" + (activeMsg ? " has-selection" : "")}>
          <div class="mail-list-pane">
            ${loading && messages.length === 0 ? html`<p style=${{ padding: "18px", color: "var(--fg2)" }}>Yükleniyor…</p>`
              : messages.length === 0 ? html`<p style=${{ padding: "18px", color: "var(--fg2)" }}>Bu klasörde e-posta bulunmuyor. Üstten "Eşitle" düğmesine bas veya yeni hesap bağla.</p>`
              : html`<ul class="mail-list">
                ${messages.map(m => html`<li key=${m.id}>
                  <button type="button" class=${"mail-row-btn" + (activeId === m.id ? " active" : "") + (m.unread ? " unread" : "")} onClick=${() => openMessage(m)}>
                    <div class="mail-row-top">
                      <span class="mail-row-sender">${m.from}</span>
                      <span style=${{ display: "inline-flex", gap: "6px", alignItems: "center", flexShrink: 0 }}>
                        ${(m.category === "acil" || m.category === "onemli") && html`<span class=${"mail-tag " + m.category}>${m.category === "acil" ? "Acil" : "Önemli"}</span>`}
                        <small style=${{ color: "var(--fg2)" }}>${relDate(m.receivedAt)}</small>
                      </span>
                    </div>
                    <span class="mail-row-subj">${m.subject || "(Konusuz)"}</span>
                    <span class="mail-row-snip">${m.summary || m.snippet}</span>
                  </button>
                </li>`)}
              </ul>`}
          </div>
          <div class="mail-reader-pane">
            ${!activeMsg ? html`<p style=${{ padding: "24px", color: "var(--fg2)" }}>Okumak için soldaki listeden bir e-posta seç.</p>` : html`<div class="mail-reader">
              <div style=${{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                <button type="button" class="btn g s" onClick=${() => { setActiveId(""); setActiveMsg(null); }}>← Listeye dön</button>
                <div style=${{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button type="button" class="btn g s" onClick=${() => toggleUnread(activeMsg)}>${activeMsg.unread ? "Okundu İşaretle" : "Okunmadı İşaretle"}</button>
                  <button type="button" class="btn g s" onClick=${() => toggleArchive(activeMsg)}>${activeMsg.archived ? "Arşivden Çıkar" : "Arşivle"}</button>
                  <button type="button" class="btn g s" onClick=${() => summarizeMsg(activeMsg)}><${Icon} n="sparkles" s=${14}/> AI Özetle</button>
                  <button type="button" class="btn s" onClick=${() => openReplyComposer(activeMsg)}>Yanıtla</button>
                  <button type="button" class="btn g s" onClick=${() => navigate?.("studio", { prompt: `Şu e-postaya dayanarak bir uygulama / çözüm tasarla:\nGönderen: ${activeMsg.from}\nKonu: ${activeMsg.subject}\nİçerik: ${String(activeMsg.body || activeMsg.snippet || "").slice(0, 2500)}` })}>Stüdyo'da Fikre Dönüştür</button>
                </div>
              </div>
              <div class="mail-reader-head">
                <h2>${activeMsg.subject || "(Konusuz)"}</h2>
                <div class="mail-reader-meta">
                  <span>Kimden: <strong>${activeMsg.from}</strong></span>
                  ${activeMsg.to && html`<span>Kime: ${activeMsg.to}</span>`}
                  <span>${relDate(activeMsg.receivedAt)}</span>
                </div>
              </div>
              ${(activeMsg.summary || (aiSuggestion.id === activeMsg.id && aiSuggestion.summary)) && html`<div class="mail-summary-box">
                <strong>AI Özeti</strong>
                <span>${aiSuggestion.id === activeMsg.id ? aiSuggestion.summary : activeMsg.summary}</span>
                ${aiSuggestion.id === activeMsg.id && aiSuggestion.reply && html`<div>
                  <small style=${{ display: "block", color: "var(--fg2)", marginBottom: "6px" }}>Önerilen Yanıt: ${aiSuggestion.reply}</small>
                  <button type="button" class="btn g s" onClick=${() => openReplyComposer(activeMsg, aiSuggestion.reply)}>Taslağa Aktar</button>
                </div>`}
              </div>`}
              <div class="mail-body-plain">${activeMsg.body || activeMsg.snippet || "(İçerik boş)"}</div>
            </div>`}
          </div>
        </div>`}
      </div>`;
    }

    return { MailInboxPage };
  };
})(window);
