(function () {
  "use strict";

  const BASE = "/api/admin/dot";
  const fmtDate = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });
  const fmtShort = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = String(target.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!target.isContentEditable;
  }

  window.GitmappDotStage = function ({ React, html, Icon, api, templates = [], onNavigate }) {
    const { useEffect, useMemo, useRef, useState } = React;

    function DotFloatingNotice({ notice, voiceOpen, onDismiss, onAction, onTalk }) {
      useEffect(() => {
        if (!notice) return;
        const onKey = event => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onDismiss(notice, "dismissed");
            return;
          }
          if ((event.code === "Space" || event.key === " ") && !isEditableTarget(event.target)) {
            event.preventDefault();
            event.stopPropagation();
            onDismiss(notice, "dismissed");
          }
        };
        addEventListener("keydown", onKey, true);
        return () => removeEventListener("keydown", onKey, true);
      }, [notice?.id]);

      if (!notice) return null;
      const priorityLabel = notice.priority === "urgent" ? "Acil" : notice.priority === "important" ? "Önemli" : notice.kind === "daily" ? "Günlük Özet" : notice.kind === "reminder" ? "Hatırlatma" : "Bildirim";
      const cls = "gm-dot-float" + (notice.priority === "urgent" ? " is-urgent" : notice.priority === "important" ? " is-important" : "");

      return html`<div class="gm-dot-float-wrap" role="region" aria-label="Oti 3B bildirimi">
        <article class=${cls} aria-live="polite">
          <div class="gm-dot-float-top">
            <span class="gm-dot-float-pill"><${Icon} n=${notice.kind === "mail" ? "mail" : notice.kind === "reminder" ? "bell" : "sparkles"} s=${13}/> ${priorityLabel}</span>
            <span class="gm-dot-float-title" title=${notice.title}>${notice.title}</span>
            <kbd class="gm-dot-float-kbd" title="Boşluk veya Esc ile kapat">Boşluk / Esc</kbd>
            <button type="button" class="btn g s" aria-label="Bildirimi kapat" onClick=${() => onDismiss(notice, "dismissed")}><${Icon} n="x" s=${15}/></button>
          </div>
          <p class="gm-dot-float-summary">${notice.summary}</p>
          <p class="gm-dot-float-ask">
            <${Icon} n="mic" s=${14}/>
            <span>${voiceOpen ? "Oti bildirimi algıladı ve dinliyor: yanıtla, hatırlat ya da notlara kaydet diyebilirsin." : "Oti ne yapmak istediğini soruyor: yanıt yaz, hatırlat veya notlarına kaydet."}</span>
          </p>
          <div class="gm-dot-float-actions">
            <button type="button" class="btn s" onClick=${() => onTalk(notice)}><${Icon} n="headphones" s=${14}/> ${voiceOpen ? "Sesle yanıtla" : "Oti ile konuş"}</button>
            ${notice.kind === "mail" && html`<button type="button" class="btn g s" onClick=${() => onAction(notice, "reply_mail")}>Yanıt taslağı</button>`}
            <button type="button" class="btn g s" onClick=${() => onAction(notice, "save_note")}>Notlara kaydet</button>
            <button type="button" class="btn g s" onClick=${() => onAction(notice, "remind")}>Hatırlat</button>
            <button type="button" class="btn g s" onClick=${() => onAction(notice, "open_stage")}>Sahnede aç</button>
          </div>
        </article>
      </div>`;
    }

    function DotStage({ open, initialView = "ozet", focusId = "", command = null, voiceStatus = "closed",
      onClose, onOpenDot, onContextChange, onNoticeCreated }) {
      const [tab, setTab] = useState(initialView || "ozet");
      const [invSection, setInvSection] = useState("apps");
      const [inventory, setInventory] = useState(null);
      const [notes, setNotes] = useState([]);
      const [noteSearch, setNoteSearch] = useState("");
      const [noteForm, setNoteForm] = useState({ title: "", body: "", tags: "" });
      const [mailStatus, setMailStatus] = useState(null);
      const [mailFolder, setMailFolder] = useState("ozet");
      const [mailQuery, setMailQuery] = useState("");
      const [inbox, setInbox] = useState({ briefing: "", messages: [], summary: {} });
      const [drafts, setDrafts] = useState([]);
      const [selectedMail, setSelectedMail] = useState(null);
      const [composer, setComposer] = useState(null); // { id?, to, subject, body, replyToId? }
      const [connectOpen, setConnectOpen] = useState(false);
      const [imapForm, setImapForm] = useState({ email: "", imapHost: "imap.hostinger.com", imapPort: "993", smtpHost: "smtp.hostinger.com", smtpPort: "465", pass: "", label: "" });
      const [presentations, setPresentations] = useState([]);
      const [activeDeck, setActiveDeck] = useState(null);
      const [slideIndex, setSlideIndex] = useState(0);
      const [deckTopic, setDeckTopic] = useState("");
      const [busy, setBusy] = useState("");
      const [banner, setBanner] = useState("");
      const [error, setError] = useState("");
      const stageRef = useRef(null);

      const templateCount = Array.isArray(templates) ? templates.length : 0;

      const loadInventory = async () => {
        const data = await api("GET", BASE + "/inventory?scope=all");
        setInventory(data);
        return data;
      };
      const loadNotes = async (q = noteSearch) => {
        const qs = q ? "?q=" + encodeURIComponent(q) : "";
        const data = await api("GET", BASE + "/notes" + qs);
        setNotes(data.notes || []);
      };
      const loadMail = async (folder = mailFolder, q = mailQuery) => {
        const [st, box, dr] = await Promise.all([
          api("GET", BASE + "/mail/status"),
          api("GET", BASE + "/mail/inbox?folder=" + encodeURIComponent(folder) + (q ? "&q=" + encodeURIComponent(q) : "")),
          api("GET", BASE + "/mail/drafts")
        ]);
        setMailStatus(st);
        setInbox(box);
        setDrafts(dr.drafts || []);
      };
      const loadPresentations = async () => {
        const data = await api("GET", BASE + "/presentations");
        const list = data.presentations || [];
        setPresentations(list);
        if (!activeDeck && list.length) {
          setActiveDeck(list[0]);
          setSlideIndex(0);
        }
      };

      const refreshAll = async () => {
        setError("");
        try {
          const results = await Promise.allSettled([loadInventory(), loadNotes(), loadMail(), loadPresentations()]);
          if (results.every((r) => r.status === "rejected")) {
            const firstErr = results.find((r) => r.status === "rejected")?.reason;
            setError(firstErr?.message || "Veriler yüklenemedi.");
          }
        } catch (err) {
          setError(err.message || "Veriler yüklenemedi.");
        }
      };

      useEffect(() => {
        if (!open) return;
        setTab(initialView || "ozet");
        refreshAll();
        stageRef.current?.focus();
      }, [open]);

      useEffect(() => {
        if (!open || !initialView) return;
        setTab(initialView);
      }, [initialView, open]);

      useEffect(() => {
        if (!open || !focusId) return;
        if (initialView === "mail") {
          openMailDetail(focusId);
        }
      }, [focusId, initialView, open]);

      useEffect(() => {
        if (!open || !command) return;
        if (command.view) setTab(command.view);
        if (command.draftPrefill) {
          setTab("mail");
          setComposer(command.draftPrefill);
        }
        if (command.action === "sonraki_slayt") {
          setTab("sunum");
          setSlideIndex(i => activeDeck?.slides?.length ? Math.min(activeDeck.slides.length - 1, i + 1) : 0);
        } else if (command.action === "onceki_slayt") {
          setTab("sunum");
          setSlideIndex(i => Math.max(0, i - 1));
        } else if (command.action === "sunum_uret") {
          setTab("sunum");
          generateDeck(command.topic || deckTopic || "Gitmapp Canlı Özet");
        } else if (command.action === "yenile") {
          refreshAll();
        }
      }, [command?.nonce]);

      useEffect(() => {
        if (!open) return;
        const slide = activeDeck?.slides?.[slideIndex];
        onContextChange?.({
          view: tab,
          title: tab === "sunum" ? (activeDeck?.title || "Slayt Sunumu") : tab === "mail" ? (selectedMail?.subject || "Mail Kutusu") : tab === "notlar" ? "Notlar ve Hatırlatmalar" : tab === "envanter" ? "Uygulama Envanteri" : "Genel Sunum",
          selectedId: tab === "mail" ? (selectedMail?.id || "") : "",
          slideIndex: tab === "sunum" ? slideIndex : undefined,
          slideTitle: tab === "sunum" ? (slide?.title || "") : ""
        });
      }, [open, tab, selectedMail?.id, slideIndex, activeDeck?.id]);

      useEffect(() => {
        if (!open) return;
        const onKey = event => {
          if (event.key === "Escape") { event.stopPropagation(); onClose(); }
          if (tab === "sunum" && activeDeck?.slides?.length && !isEditableTarget(event.target)) {
            if (event.key === "ArrowRight") setSlideIndex(i => Math.min(activeDeck.slides.length - 1, i + 1));
            if (event.key === "ArrowLeft") setSlideIndex(i => Math.max(0, i - 1));
          }
        };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
      }, [open, tab, activeDeck?.slides?.length]);

      const isGitStage = BASE === "/api/admin/dot";
      const personaName = "Oti";

      const run = async (key, fn, okMsg = "") => {
        setBusy(key);
        setError("");
        setBanner("");
        try {
          await fn();
          if (okMsg) setBanner(okMsg);
        } catch (err) {
          setError(err.message || "İşlem tamamlanamadı.");
        } finally {
          setBusy("");
        }
      };

      const openMailDetail = async id => {
        if (!id) return;
        await run("mail-read", async () => {
          const data = await api("GET", BASE + "/mail/messages/" + encodeURIComponent(id));
          setSelectedMail(data.message);
          loadMail().catch(() => {});
        });
      };

      const summarizeMail = async id => {
        await run("mail-sum", async () => {
          const data = await api("POST", BASE + "/mail/messages/" + encodeURIComponent(id) + "/summarize", {});
          setSelectedMail(data.message);
          if (data.suggestedReply) {
            setComposer({
              to: data.message.from,
              subject: /^re:/i.test(data.message.subject) ? data.message.subject : "Re: " + data.message.subject,
              body: data.suggestedReply,
              replyToId: data.message.id
            });
          }
          loadMail().catch(() => {});
        }, `${personaName} e-postayı özetledi ve yanıt taslağını hazırladı.`);
      };

      const saveDraft = async event => {
        event.preventDefault();
        if (!composer) return;
        await run("draft-save", async () => {
          if (composer.id) {
            const res = await api("PATCH", BASE + "/mail/drafts/" + encodeURIComponent(composer.id), composer);
            setComposer(res.draft);
          } else {
            const res = await api("POST", BASE + "/mail/drafts", composer);
            setComposer(res.draft);
          }
          await loadMail();
        }, "Taslak kaydedildi. Onaylayıp gönderebilirsin.");
      };

      const approveAndSendDraft = async draft => {
        await run("draft-send", async () => {
          let targetId = draft.id;
          if (!targetId) {
            const created = await api("POST", BASE + "/mail/drafts", draft);
            targetId = created.draft.id;
          } else if (composer?.id === targetId) {
            await api("PATCH", BASE + "/mail/drafts/" + encodeURIComponent(targetId), composer);
          }
          await api("POST", BASE + "/mail/drafts/" + encodeURIComponent(targetId) + "/send", {});
          setComposer(null);
          await loadMail();
          await loadInventory();
        }, "E-posta onaylı olarak gönderildi.");
      };

      const connectGmail = () => run("gmail", async () => {
        const res = await api("POST", BASE + "/mail/gmail/authorize", {});
        location.assign(res.url);
      });

      const connectImap = event => {
        event.preventDefault();
        run("imap", async () => {
          await api("POST", BASE + "/mail/connect/imap", imapForm);
          setConnectOpen(false);
          setImapForm(f => ({ ...f, pass: "" }));
          await api("POST", BASE + "/mail/sync", {});
          await loadMail();
          await loadInventory();
        }, "Posta hesabı bağlandı ve gelen kutusu senkronize edildi.");
      };

      const importSavedMail = configId => run("imap", async () => {
        await api("POST", BASE + "/mail/connect/imap", { configId });
        setConnectOpen(false);
        await api("POST", BASE + "/mail/sync", {});
        await loadMail();
        await loadInventory();
      }, "Kayıtlı posta ayarı aktarıldı ve gelen kutusu senkronize edildi.");

      const syncMail = () => run("sync", async () => {
        await api("POST", BASE + "/mail/sync", {});
        await loadMail();
        await loadInventory();
      }, "Gelen kutusu güncellendi.");

      const createNote = event => {
        event.preventDefault();
        run("note", async () => {
          await api("POST", BASE + "/notes", noteForm);
          setNoteForm({ title: "", body: "", tags: "" });
          await loadNotes();
          await loadInventory();
        }, "Not kaydedildi.");
      };

      const quickSaveMailAsNote = msg => run("note", async () => {
        await api("POST", BASE + "/notes", {
          title: "Mail · " + msg.subject,
          body: `${msg.from}\n\n${msg.summary || msg.snippet || msg.body || ""}`,
          tags: ["mail", msg.category],
          refKind: "mail",
          refId: msg.id
        });
        await loadNotes();
        await loadInventory();
      }, "E-posta notlarına kaydedildi.");

      const generateDeck = (topicText = deckTopic) => run("deck", async () => {
        const res = await api("POST", BASE + "/presentations/generate", { topic: topicText, theme: "editorial", ai: !!topicText });
        setActiveDeck(res.presentation);
        setSlideIndex(0);
        setTab("sunum");
        await loadPresentations();
        await loadInventory();
      }, "İnteraktif sunum canlı verilerle hazırlandı.");

      const triggerDailyNotice = () => run("brief", async () => {
        const res = await api("POST", BASE + "/notices", { briefing: true });
        if (res.notice) onNoticeCreated?.(res.notice);
      }, "Günlük 3B özet bildirimi gönderildi.");

      const counts = inventory?.counts || {};
      const allTemplatesCount = templateCount + (counts.templateSources || 0);
      const pendingDrafts = useMemo(() => drafts.filter(d => d.status !== "sent"), [drafts]);

      if (!open) return null;

      return html`<div class="gm-dot-stage-bg" role="dialog" aria-modal="true" aria-label=${isGitStage ? "Oti Yönetim İnteraktif Sahnesi" : "Oti İnteraktif Sunum Sahnesi"} onClick=${onClose}>
        <section class="gm-dot-stage" ref=${stageRef} tabindex="-1" onClick=${e => e.stopPropagation()}>
          <header class="gm-dot-stage-head">
            <div class="gm-dot-stage-brand">
              <span class="gm-dot-mark" aria-hidden="true"><${Icon} n="sparkles" s=${18}/></span>
              <div>
                <h2>${isGitStage ? "Oti Yönetim Sahnesi" : "Oti Sahnesi"}</h2>
                <small>${voiceStatus === "listening" ? `${personaName} seni dinliyor · ekrandakini sesle yönetebilirsin` : voiceStatus === "speaking" ? `${personaName} konuşuyor` : voiceStatus === "ready" ? "Sesli kontrol açık" : isGitStage ? "OpenAI yönetim koordinasyonu, mail kutusu, notlar ve canlı envanter" : "İnteraktif sunum, mail kutusu, notlar ve canlı uygulama envanteri"}</small>
              </div>
            </div>
            <div class="gm-dot-stage-head-acts">
              <button type="button" class="btn g s gm-dot-act" title="3B Günlük Bildirim" aria-label="3B Günlük Bildirim" disabled=${!!busy} onClick=${triggerDailyNotice}><${Icon} n="bell" s=${15}/><span class="gm-dot-act-label">3B Günlük Bildirim</span></button>
              <button type="button" class="btn g s gm-dot-act" title="Sunum Üret" aria-label="Sunum Üret" disabled=${!!busy} onClick=${() => generateDeck(deckTopic || "Canlı Çalışma Özeti")}><${Icon} n="layers" s=${15}/><span class="gm-dot-act-label">Sunum Üret</span></button>
              <button type="button" class="btn s gm-dot-act is-voice" title="Sesle Devam Et" aria-label="Sesle Devam Et" onClick=${() => onOpenDot?.()}><${Icon} n="mic" s=${15}/><span class="gm-dot-act-label">Sesle Devam Et</span></button>
              <button type="button" class="btn g s" aria-label=${isGitStage ? "Oti Yönetim Sahnesini kapat" : "Oti Sahnesini kapat"} onClick=${onClose}><${Icon} n="x" s=${16}/></button>
            </div>
          </header>

          <nav class="gm-dot-stage-nav" role="tablist" aria-label=${isGitStage ? "Oti Yönetim Sahnesi görünümleri" : "Oti Sahnesi görünümleri"}>
            ${[
              ["ozet", "Genel Sunum", "sparkles", null],
              ["mail", "Mail Kutusu", "mail", counts.mailUrgent || counts.mailUnread || null, !!counts.mailUrgent],
              ["notlar", "Notlar & Hatırlatmalar", "edit", (counts.notes || 0) + (counts.remindersPending || 0) || null],
              ["envanter", "Envanter & Ekranlar", "layers", counts.projects || null],
              ["sunum", "Slayt Sunumu", "play", presentations.length || null]
            ].map(([id, label, icon, badge, isUrgent]) => html`<button key=${id} type="button" role="tab" aria-selected=${tab === id}
              class="gm-dot-stage-tab" data-tab=${id} onClick=${() => setTab(id)}>
              <${Icon} n=${icon} s=${15}/><span>${label}</span>
              ${badge ? html`<b class=${isUrgent ? "urgent" : ""}>${badge}</b>` : ""}
            </button>`)}
          </nav>

          <div class="gm-dot-stage-body" key=${tab} data-tab=${tab}>
            ${error && html`<p class="gm-dot-alert" role="alert">${error}</p>`}
            ${banner && html`<p class="gm-dot-realtime-note" role="status">${banner}</p>`}

            ${tab === "ozet" && html`
              <div class="gm-dot-kpi-grid">
                <button type="button" class="gm-dot-kpi" onClick=${() => { setInvSection("apps"); setTab("envanter"); }}>
                  <span>Ekranlar & Web Sayfaları</span>
                  <strong>${counts.projects ?? 0}</strong>
                  <small>${counts.webPages ?? 0} web · ${counts.apps ?? 0} uygulama · ${counts.published ?? 0} yayında</small>
                </button>
                <button type="button" class="gm-dot-kpi" onClick=${() => { setInvSection("docs"); setTab("envanter"); }}>
                  <span>Belgeler & Sunumlar</span>
                  <strong>${counts.documents ?? 0}</strong>
                  <small>${counts.reports ?? 0} rapor · ${counts.notes ?? 0} not · ${counts.presentations ?? 0} sunum</small>
                </button>
                <button type="button" class="gm-dot-kpi" onClick=${() => { setInvSection("work"); setTab("envanter"); }}>
                  <span>Yapılan İşler & PR’lar</span>
                  <strong>${counts.prs ?? 0} PR</strong>
                  <small>${counts.works ?? 0} toplam çalışma kaydı</small>
                </button>
                <button type="button" class="gm-dot-kpi" onClick=${() => setTab("mail")}>
                  <span>Gelen Kutusu</span>
                  <strong>${counts.mailUnread ?? 0}</strong>
                  <small>${counts.mailUrgent ?? 0} acil · ${counts.mailImportant ?? 0} önemli · ${counts.mailDrafts ?? 0} taslak</small>
                </button>
                <button type="button" class="gm-dot-kpi" onClick=${() => { setInvSection("connectors"); setTab("envanter"); }}>
                  <span>Bağlantılar / Connector</span>
                  <strong>${counts.connectorsConnected ?? 0}/${counts.connectorsTotal ?? 0}</strong>
                  <small>Aktif bağlı hizmetler</small>
                </button>
                <button type="button" class="gm-dot-kpi" onClick=${() => { setInvSection("skills"); setTab("envanter"); }}>
                  <span>Beceriler & Şablonlar</span>
                  <strong>${counts.skills ?? 0} / ${allTemplatesCount}</strong>
                  <small>${counts.customSkills ?? 0} özel tasarım becerisi</small>
                </button>
              </div>

              <div class="gm-dot-split-2">
                <article class="gm-dot-card">
                  <header><h3>Öncelikli E-postalar</h3><button type="button" class="btn g s" onClick=${() => setTab("mail")}>Kutuyu aç</button></header>
                  <p>${inbox.briefing || "Bağlı hesaplarını senkronize edip acil/önemli özetleri burada gör."}</p>
                  ${(inbox.messages || []).slice(0, 4).map(m => html`<button key=${m.id} type="button" class="gm-dot-mail-row" onClick=${() => { setTab("mail"); openMailDetail(m.id); }}>
                    <div class="gm-dot-mail-row-top"><span>${m.from}</span><span class=${"gm-dot-badge " + (m.category === "acil" ? "urgent" : m.category === "onemli" ? "important" : "")}>${m.category}</span></div>
                    <strong>${m.subject}</strong>
                    <p>${m.summary || m.snippet}</p>
                  </button>`)}
                </article>

                <article class="gm-dot-card">
                  <header><h3>Son Projeler, PR’lar ve İstatistik</h3><button type="button" class="btn g s" onClick=${() => setTab("sunum")}>Slayt olarak sun</button></header>
                  <p>Kredi: <b>${inventory?.stats?.credits ?? 0}</b> · 7 gün görüntüleme: <b>${inventory?.stats?.events7d?.views ?? 0}</b> · Açık Core bulgusu: <b>${inventory?.stats?.openFindings?.length ?? 0}</b></p>
                  ${(inventory?.projects?.items || []).slice(0, 4).map(p => html`<div key=${p.id} class="gm-dot-mail-row">
                    <div class="gm-dot-mail-row-top"><strong>${p.title}</strong><span class=${"gm-dot-badge " + (p.published ? "ok" : "")}>${p.published ? "Yayında" : "Taslak"}</span></div>
                    <p>${p.kind === "site" ? "Web sayfası" : p.kind === "game" ? "Oyun" : "Uygulama"}${p.repo ? " · " + p.repo : ""}</p>
                  </div>`)}
                </article>
              </div>
            `}

            ${tab === "mail" && html`
              <div class="gm-dot-mail-bar">
                <div class="gm-dot-mail-folders" role="group" aria-label="Mail klasörleri">
                  ${[
                    ["ozet", "Özet", inbox.summary?.unread || 0],
                    ["acil", "Acil", inbox.summary?.urgent || 0],
                    ["onemli", "Önemli", inbox.summary?.important || 0],
                    ["tumu", "Tümü", inbox.summary?.total || 0],
                    ["taslaklar", "Taslaklar", pendingDrafts.length],
                    ["gonderilenler", "Gönderilenler", inbox.summary?.sent || 0]
                  ].map(([id, label, n]) => html`<button key=${id} type="button" class=${"btn s " + (mailFolder === id ? "" : "g")}
                    onClick=${() => { setMailFolder(id); if (id !== "taslaklar") loadMail(id, mailQuery); }}>
                    ${label}${n ? " (" + n + ")" : ""}
                  </button>`)}
                </div>
                <input class="in gm-dot-mail-search" aria-label="E-postalarda ara" placeholder="Konu, gönderen veya özet ara…"
                  value=${mailQuery} onInput=${e => { const v = e.target.value; setMailQuery(v); loadMail(mailFolder, v); }}/>
                <button type="button" class="btn g s" disabled=${!!busy} onClick=${syncMail}>${busy === "sync" ? "Eşitleniyor…" : "Senkronize et"}</button>
                <button type="button" class="btn s" onClick=${() => setComposer({ to: "", subject: "", body: "" })}>+ Yeni Posta</button>
                <button type="button" class="btn g s" onClick=${() => setConnectOpen(v => !v)}>${connectOpen ? "Bağlantıyı gizle" : "Hesap Bağla"}</button>
              </div>

              ${(connectOpen || (mailStatus && !mailStatus.accounts?.length)) && html`<div class="gm-dot-mail-form">
                <header style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                  <b>Posta Hesabı Bağla (Gmail veya IMAP/SMTP)</b>
                  ${mailStatus?.gmailConfigured
                    ? html`<button type="button" class="btn s" disabled=${!!busy} onClick=${connectGmail}>Gmail ile OAuth Bağla</button>`
                    : html`<span class="gm-dot-badge">Gmail OAuth için sunucuda GOOGLE_CLIENT_ID gerekli · IMAP ile hemen bağlan</span>`}
                </header>
                ${mailStatus?.savedConfigs?.length > 0 && html`<div class="gm-dot-actions">
                  <span>Kayıtlı sunucu maili:</span>
                  ${mailStatus.savedConfigs.map(cfg => html`<button key=${cfg.id} type="button" class="btn g s" disabled=${!!busy} onClick=${() => importSavedMail(cfg.id)}>${cfg.label} (${cfg.smtp_user})</button>`)}
                </div>`}
                <form class="gm-dot-mail-form" style=${{ padding: 0, border: 0 }} onSubmit=${connectImap}>
                  <div class="gm-dot-form-row">
                    <input class="in" aria-label="E-posta adresi" type="email" required placeholder="ad@alanadin.com" value=${imapForm.email} onInput=${e => setImapForm(f => ({ ...f, email: e.target.value }))}/>
                    <input class="in" aria-label="Posta şifresi veya uygulama şifresi" type="password" required placeholder="Şifre / Uygulama şifresi" value=${imapForm.pass} onInput=${e => setImapForm(f => ({ ...f, pass: e.target.value }))}/>
                    <input class="in" aria-label="Hesap etiketi" placeholder="Etiket (ör. İş Maili)" value=${imapForm.label} onInput=${e => setImapForm(f => ({ ...f, label: e.target.value }))}/>
                  </div>
                  <div class="gm-dot-form-row">
                    <input class="in" aria-label="IMAP sunucusu" required placeholder="imap.hostinger.com" value=${imapForm.imapHost} onInput=${e => setImapForm(f => ({ ...f, imapHost: e.target.value }))}/>
                    <input class="in" aria-label="IMAP portu" placeholder="993" value=${imapForm.imapPort} onInput=${e => setImapForm(f => ({ ...f, imapPort: e.target.value }))}/>
                    <input class="in" aria-label="SMTP sunucusu" required placeholder="smtp.hostinger.com" value=${imapForm.smtpHost} onInput=${e => setImapForm(f => ({ ...f, smtpHost: e.target.value }))}/>
                    <input class="in" aria-label="SMTP portu" placeholder="465" value=${imapForm.smtpPort} onInput=${e => setImapForm(f => ({ ...f, smtpPort: e.target.value }))}/>
                  </div>
                  <div class="gm-dot-actions">
                    <button type="submit" class="btn s" disabled=${!!busy}>IMAP/SMTP Bağla ve Oku</button>
                  </div>
                </form>
                ${mailStatus?.accounts?.length > 0 && html`<div class="gm-dot-actions">
                  ${mailStatus.accounts.map(a => html`<span key=${a.id} class="gm-dot-badge ok">${a.label} (${a.provider})</span>`)}
                </div>`}
              </div>`}

              ${composer && html`<form class="gm-dot-mail-form" onSubmit=${saveDraft}>
                <header style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                  <b>${composer.id ? "Onay Bekleyen E-posta Taslağı" : "Yeni E-posta / Yanıt Taslağı"}</b>
                  <button type="button" class="btn g s" aria-label="Taslak penceresini kapat" onClick=${() => setComposer(null)}><${Icon} n="x" s=${15}/></button>
                </header>
                <div class="gm-dot-form-row">
                  <input class="in" aria-label="Alıcı e-posta adresi" required placeholder="alici@ornek.com" value=${composer.to} onInput=${e => setComposer(c => ({ ...c, to: e.target.value }))}/>
                  <input class="in" aria-label="E-posta konusu" required placeholder="Konu" value=${composer.subject} onInput=${e => setComposer(c => ({ ...c, subject: e.target.value }))}/>
                </div>
                <textarea class="in" aria-label="E-posta içeriği" rows="5" required placeholder="Yanıtını yaz veya Oti’ye sesle yazdır…" value=${composer.body} onInput=${e => setComposer(c => ({ ...c, body: e.target.value }))}></textarea>
                <div class="gm-dot-actions">
                  <button type="button" class="btn s" disabled=${!!busy} onClick=${() => approveAndSendDraft(composer)}><${Icon} n="send" s=${14}/> Onayla ve Gönder</button>
                  <button type="submit" class="btn g s" disabled=${!!busy}>Taslağı Kaydet</button>
                  <button type="button" class="btn g s" onClick=${() => setComposer(null)}>Vazgeç</button>
                </div>
              </form>`}

              <div class="gm-dot-mail-split">
                <div class="gm-dot-mail-list" role="list" aria-label="E-posta listesi">
                  ${mailFolder === "taslaklar" ? (
                    pendingDrafts.length ? pendingDrafts.map(d => html`<button key=${d.id} type="button" class="gm-dot-mail-row" onClick=${() => setComposer(d)}>
                      <div class="gm-dot-mail-row-top"><span>${d.to}</span><span class="gm-dot-badge important">Onay bekliyor</span></div>
                      <strong>${d.subject}</strong>
                      <p>${d.body}</p>
                    </button>`) : html`<p class="gm-dot-realtime-note">Onay bekleyen taslak yok.</p>`
                  ) : (
                    inbox.messages?.length ? inbox.messages.map(m => html`<button key=${m.id} type="button"
                      class=${"gm-dot-mail-row" + (selectedMail?.id === m.id ? " is-active" : "") + (m.unread ? " is-unread" : "")}
                      onClick=${() => openMailDetail(m.id)}>
                      <div class="gm-dot-mail-row-top">
                        <span>${m.from}</span>
                        <span class=${"gm-dot-badge " + (m.category === "acil" ? "urgent" : m.category === "onemli" ? "important" : "")}>${m.category}</span>
                      </div>
                      <strong>${m.subject}</strong>
                      <p>${m.summary || m.snippet}</p>
                      <small>${fmtShort.format(m.receivedAt)}</small>
                    </button>`) : html`<p class="gm-dot-realtime-note">${inbox.briefing || "Bu bölümde e-posta bulunmuyor."}</p>`
                  )}
                </div>

                <div class="gm-dot-mail-detail">
                  ${selectedMail ? html`
                    <header style=${{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <div>
                        <h3 style=${{ margin: 0 }}>${selectedMail.subject}</h3>
                        <small>${selectedMail.from} · ${fmtDate.format(selectedMail.receivedAt)}</small>
                      </div>
                      <span class=${"gm-dot-badge " + (selectedMail.category === "acil" ? "urgent" : selectedMail.category === "onemli" ? "important" : "")}>${selectedMail.category}</span>
                    </header>
                    ${selectedMail.summary && html`<div class="gm-dot-card" style=${{ background: "var(--bg)" }}><b>${personaName} Özeti</b><p>${selectedMail.summary}</p></div>`}
                    <pre class="gm-dot-mail-body">${selectedMail.body || selectedMail.snippet || "(İçerik yok)"}</pre>
                    <div class="gm-dot-actions">
                      <button type="button" class="btn s" disabled=${!!busy} onClick=${() => setComposer({
                        to: selectedMail.from,
                        subject: /^re:/i.test(selectedMail.subject) ? selectedMail.subject : "Re: " + selectedMail.subject,
                        body: "",
                        replyToId: selectedMail.id
                      })}>Yanıt Yaz</button>
                      <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => summarizeMail(selectedMail.id)}>${busy === "mail-sum" ? "Özetleniyor…" : `${personaName} Özetle & Yanıt Öner`}</button>
                      <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => quickSaveMailAsNote(selectedMail)}>Notlara Kaydet</button>
                      <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => run("arch", async () => {
                        await api("POST", BASE + "/mail/messages/" + encodeURIComponent(selectedMail.id) + "/archive", { archived: !selectedMail.archived });
                        setSelectedMail(null);
                        await loadMail();
                      }, "E-posta arşivlendi.")}>Arşivle</button>
                    </div>
                  ` : html`<p class="gm-dot-realtime-note">Okumak, özetlemek veya sesle yanıtlamak için soldan bir e-posta seç.</p>`}
                </div>
              </div>
            `}

            ${tab === "notlar" && html`
              <div class="gm-dot-split-2">
                <div class="gm-dot-card">
                  <header><h3>${personaName} Notlarım (${notes.length})</h3></header>
                  <form class="gm-dot-mail-form" style=${{ padding: 0, border: 0 }} onSubmit=${createNote}>
                    <input class="in" aria-label="Yeni not başlığı" placeholder="Not başlığı" value=${noteForm.title} onInput=${e => setNoteForm(f => ({ ...f, title: e.target.value }))}/>
                    <textarea class="in" aria-label="Yeni not içeriği" rows="3" placeholder=${`Notunu yaz ya da ${personaName}’a sesle söyle…`} value=${noteForm.body} onInput=${e => setNoteForm(f => ({ ...f, body: e.target.value }))}></textarea>
                    <div class="gm-dot-actions">
                      <input class="in" aria-label="Not etiketleri" placeholder="Etiketler (virgülle)" value=${noteForm.tags} onInput=${e => setNoteForm(f => ({ ...f, tags: e.target.value }))}/>
                      <button type="submit" class="btn s" disabled=${!!busy}>Not Kaydet</button>
                    </div>
                  </form>
                  <input class="in" aria-label="Notlarda ara" placeholder="Notlarda ara…" value=${noteSearch} onInput=${e => { setNoteSearch(e.target.value); loadNotes(e.target.value); }}/>
                  ${notes.map(n => html`<div key=${n.id} class="gm-dot-card" style=${{ background: "var(--bg)" }}>
                    <header>
                      <b>${n.pinned ? "★ " : ""}${n.title}</b>
                      <div class="gm-dot-actions">
                        <button type="button" class="btn g s" onClick=${() => run("pin", async () => { await api("PATCH", BASE + "/notes/" + encodeURIComponent(n.id), { pinned: !n.pinned }); await loadNotes(); })}>${n.pinned ? "Kaldır" : "Sabitle"}</button>
                        <button type="button" class="btn g s" onClick=${() => run("del", async () => { await api("DELETE", BASE + "/notes/" + encodeURIComponent(n.id)); await loadNotes(); await loadInventory(); })}>Sil</button>
                      </div>
                    </header>
                    <p style=${{ whiteSpace: "pre-wrap" }}>${n.body}</p>
                    ${n.tags?.length > 0 && html`<div class="gm-dot-actions">${n.tags.map(t => html`<span key=${t} class="gm-dot-badge">#${t}</span>`)}</div>`}
                  </div>`)}
                </div>

                <div class="gm-dot-card">
                  <header><h3>Hatırlatmalar (${inventory?.reminders?.length ?? 0})</h3><button type="button" class="btn g s" onClick=${() => onOpenDot?.()}>Sesle hatırlatma ekle</button></header>
                  ${(inventory?.reminders || []).length ? inventory.reminders.map(r => html`<div key=${r.id} class="gm-dot-card" style=${{ background: "var(--bg)" }}>
                    <header><b>${r.title}</b><span class=${"gm-dot-badge " + (r.state === "due" ? "urgent" : "ok")}>${r.state === "due" ? "Zamanı geldi" : "Planlı"}</span></header>
                    <small>${fmtDate.format(r.due)}</small>
                  </div>`) : html`<p class="gm-dot-realtime-note">Henüz hatırlatma yok. Oti’ye “yarın saat 10'da hatırlat” diyebilirsin.</p>`}
                </div>
              </div>
            `}

            ${tab === "envanter" && html`
              <div class="gm-dot-actions" role="group" aria-label="Envanter kategorileri">
                ${[
                  ["apps", `Projeler & Web (${counts.projects ?? 0})`],
                  ["docs", `Belgeler & Raporlar (${counts.documents ?? 0})`],
                  ["work", `İşler & PR’lar (${counts.prs ?? 0})`],
                  ["stats", "İstatistikler"],
                  ["connectors", `Bağlantılar (${counts.connectorsConnected ?? 0}/${counts.connectorsTotal ?? 0})`],
                  ["skills", `Beceriler (${counts.skills ?? 0})`],
                  ["templates", `Şablonlar (${allTemplatesCount})`]
                ].map(([id, label]) => html`<button key=${id} type="button" class=${"btn s " + (invSection === id ? "" : "g")} onClick=${() => setInvSection(id)}>${label}</button>`)}
              </div>

              ${invSection === "apps" && html`<div class="gm-dot-cards">
                ${(inventory?.projects?.items || []).map(p => html`<article key=${p.id} class="gm-dot-card">
                  <header><h3>${p.title}</h3><span class=${"gm-dot-badge " + (p.published ? "ok" : "")}>${p.published ? "Yayında" : "Taslak"}</span></header>
                  <p>${p.kind === "site" ? "Web sayfası" : p.kind === "game" ? "Oyun" : "Uygulama"}${p.category ? " · " + p.category : ""}</p>
                  <small>${p.opens} açılma · ${p.downloads} indirme${p.repo ? " · " + p.repo : ""}</small>
                  ${p.url && html`<a href=${p.url} target="_blank" rel="noopener noreferrer">${p.url}</a>`}
                </article>`)}
              </div>`}

              ${invSection === "docs" && html`<div class="gm-dot-cards">
                ${(inventory?.documents?.reports || []).map(r => html`<article key=${r.id} class="gm-dot-card">
                  <header><h3>${r.title || "Rapor"}</h3><span class="gm-dot-badge">${r.kind}</span></header>
                  <small>${r.created}</small>
                </article>`)}
                ${(inventory?.documents?.presentations || []).map(pr => html`<article key=${pr.id} class="gm-dot-card">
                  <header><h3>${pr.title}</h3><span class="gm-dot-badge important">${pr.slideCount} slayt</span></header>
                  <p>${pr.subtitle || "Oti interaktif sunumu"}</p>
                  <button type="button" class="btn g s" onClick=${() => { const found = presentations.find(x => x.id === pr.id); if (found) { setActiveDeck(found); setSlideIndex(0); setTab("sunum"); } }}>Sunumu aç</button>
                </article>`)}
              </div>`}

              ${invSection === "work" && html`<div class="gm-dot-cards">
                ${(inventory?.work?.prs || []).map(pr => html`<article key=${pr.id} class="gm-dot-card">
                  <header><h3>${pr.title}</h3><span class="gm-dot-badge important">PR #${pr.number || "-"}</span></header>
                  <p>Dal: ${pr.branch || "-"} · Durum: ${pr.status} · ${pr.filesCount} dosya</p>
                  ${pr.url && html`<a href=${pr.url} target="_blank" rel="noopener noreferrer">PR’ı aç</a>`}
                </article>`)}
                ${(inventory?.work?.agentProjects || []).map(ap => html`<article key=${ap.id} class="gm-dot-card">
                  <header><h3>${ap.title || ap.repo}</h3><span class="gm-dot-badge">Kod Projesi</span></header>
                  <p>${ap.repo} · ${ap.branch || "main"}</p>
                </article>`)}
              </div>`}

              ${invSection === "stats" && html`<div class="gm-dot-kpi-grid">
                <div class="gm-dot-kpi"><span>Kredi Bakiyesi</span><strong>${inventory?.stats?.credits ?? 0}</strong><small>Toplam harcanan: ${inventory?.stats?.usage?.credits ?? 0}</small></div>
                <div class="gm-dot-kpi"><span>AI Çağrısı</span><strong>${inventory?.stats?.usage?.calls ?? 0}</strong><small>${inventory?.stats?.usage?.tokens ?? 0} token</small></div>
                <div class="gm-dot-kpi"><span>7 Gün Ekran Görünümü</span><strong>${inventory?.stats?.events7d?.views ?? 0}</strong><small>${inventory?.stats?.events7d?.errors ?? 0} arayüz hatası</small></div>
                <div class="gm-dot-kpi"><span>Core Agent Bulgusu</span><strong>${inventory?.stats?.openFindings?.length ?? 0}</strong><small>Açık inceleme kaydı</small></div>
              </div>`}

              ${invSection === "connectors" && html`<div class="gm-dot-cards">
                ${(inventory?.connectors || []).map(c => html`<article key=${c.id} class="gm-dot-card">
                  <header><h3>${c.name}</h3><span class=${"gm-dot-badge " + (c.connected ? "ok" : "")}>${c.connected ? "Bağlı" : "Bağlı değil"}</span></header>
                  <p>${c.detail}</p>
                  <button type="button" class="btn g s" onClick=${() => c.id === "mail" ? (setTab("mail"), setConnectOpen(true)) : (onClose(), onNavigate?.("baglantilar"))}>Yönet</button>
                </article>`)}
              </div>`}

              ${invSection === "skills" && html`<div class="gm-dot-cards">
                ${(inventory?.skills?.custom || []).map(s => html`<article key=${s.name} class="gm-dot-card">
                  <header><h3>${s.name}</h3><span class="gm-dot-badge important">Özel Beceri</span></header>
                  <p>${String(s.instruction || "").slice(0, 160)}</p>
                </article>`)}
                ${(inventory?.skills?.platform || []).slice(0, 18).map(s => html`<article key=${s.id} class="gm-dot-card">
                  <header><h3>${s.name}</h3><span class="gm-dot-badge">${s.kind || s.cat || "Beceri"}</span></header>
                  <p>${s.who || "Gitmapp platform becerisi"}</p>
                </article>`)}
              </div>`}

              ${invSection === "templates" && html`<div class="gm-dot-cards">
                ${templates.slice(0, 18).map(tp => html`<article key=${tp.id} class="gm-dot-card">
                  <header><h3>${tp.name}</h3><span class="gm-dot-badge">${tp.sector || "Şablon"}</span></header>
                  <p>${tp.desc || tp.tag || "Hazır şablon"}</p>
                </article>`)}
                ${(inventory?.templates?.depoSites || []).map(d => html`<article key=${d.id} class="gm-dot-card">
                  <header><h3>${d.host || d.url}</h3><span class="gm-dot-badge">Depo</span></header>
                  <p>${d.url}</p>
                </article>`)}
              </div>`}
            `}

            ${tab === "sunum" && html`
              <div class="gm-dot-mail-bar">
                <input class="in" style=${{ flex: "1 1 240px" }} aria-label="Sunum konusu" placeholder="Ör. Haftalık ürün, mail ve PR sunumu hazırla…" value=${deckTopic} onInput=${e => setDeckTopic(e.target.value)}/>
                <button type="button" class="btn s" disabled=${!!busy} onClick=${() => generateDeck(deckTopic)}>${busy === "deck" ? "Hazırlanıyor…" : "Oti ile Sunum Üret"}</button>
                ${presentations.length > 0 && html`<select class="in" aria-label="Kayıtlı sunum seç" value=${activeDeck?.id || ""} onChange=${e => { const f = presentations.find(x => x.id === e.target.value); if (f) { setActiveDeck(f); setSlideIndex(0); } }}>
                  ${presentations.map(p => html`<option key=${p.id} value=${p.id}>${p.title}</option>`)}
                </select>`}
              </div>

              ${activeDeck?.slides?.length ? (() => {
                const s = activeDeck.slides[Math.min(slideIndex, activeDeck.slides.length - 1)];
                return html`<article class="gm-dot-slide-frame" aria-live="polite">
                  <div class="gm-dot-slide-head">
                    <span class="gm-dot-badge important" style=${{ justifySelf: "start" }}>${s.badge || `Slayt ${slideIndex + 1}`}</span>
                    <h3>${s.title}</h3>
                    ${s.subtitle && html`<p>${s.subtitle}</p>`}
                  </div>
                  ${s.metrics?.length > 0 && html`<div class="gm-dot-kpi-grid">
                    ${s.metrics.map((m, i) => html`<div key=${i} class="gm-dot-kpi"><span>${m.label}</span><strong>${m.value}</strong>${m.note && html`<small>${m.note}</small>`}</div>`)}
                  </div>`}
                  ${s.items?.length > 0 && html`<div class="gm-dot-cards">
                    ${s.items.map((it, i) => html`<div key=${i} class="gm-dot-card"><header><h3>${it.title}</h3>${it.meta && html`<span class="gm-dot-badge">${it.meta}</span>`}</header>${it.detail && html`<p>${it.detail}</p>`}</div>`)}
                  </div>`}
                  ${s.bullets?.length > 0 && html`<ul class="gm-dot-slide-bullets">${s.bullets.map((b, i) => html`<li key=${i}>${b}</li>`)}</ul>`}
                  <footer class="gm-dot-slide-foot">
                    <div class="gm-dot-actions">
                      <button type="button" class="btn g s" disabled=${slideIndex === 0} onClick=${() => setSlideIndex(i => Math.max(0, i - 1))}>Önceki</button>
                      <button type="button" class="btn s" disabled=${slideIndex >= activeDeck.slides.length - 1} onClick=${() => setSlideIndex(i => Math.min(activeDeck.slides.length - 1, i + 1))}>Sonraki</button>
                    </div>
                    <div class="gm-dot-slide-dots" role="tablist" aria-label="Slayt gezintisi">
                      ${activeDeck.slides.map((sl, idx) => html`<button key=${sl.id || idx} type="button" class="gm-dot-slide-dot"
                        aria-label=${"Slayt " + (idx + 1)} aria-current=${idx === slideIndex ? "true" : undefined} onClick=${() => setSlideIndex(idx)}></button>`)}
                    </div>
                    <small>${slideIndex + 1} / ${activeDeck.slides.length} · ← / → veya sesle “sonraki slayt”</small>
                  </footer>
                </article>`;
              })() : html`<div class="gm-dot-card">
                <h3>Anında İnteraktif Sunum</h3>
                <p>Oti, uygulamadaki tüm projeler, web sayfaları, belgeler, PR’lar, bağlantılar, beceriler ve maillerden tek tıkla veya sesli komutla slayt sunumu oluşturur.</p>
                <div class="gm-dot-actions"><button type="button" class="btn s" disabled=${!!busy} onClick=${() => generateDeck("Gitmapp Canlı Özet")}>İlk Sunumu Oluştur</button></div>
              </div>`}
            `}
          </div>
        </section>
      </div>`;
    }

    return { DotFloatingNotice, DotStage };
  };
})();
