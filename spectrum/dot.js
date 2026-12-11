(function () {
  const endpoint = "/api/admin/dot";
  const labels = {
    acik: "Hazırlanıyor", calisiyor: "Çalışıyor", soru: "Yanıt bekliyor", hazir: "PR incelemeye hazır",
    test: "Test kontrolleri bekleniyor", sorun: "İş tamamlanamadı", durduruldu: "Durduruldu",
    yayinlaniyor: "Yayın sürüyor", birlestirildi: "Birleştirildi", yayinda: "Yayında",
    yayin_hatasi: "Yayın tamamlanamadı", kapali: "Oturum kapalı"
  };
  const active = state => ["calisiyor", "soru"].includes(state);
  const query = (project, studio) => "?project=" + encodeURIComponent(project || "") + (studio ? "&studio=" + encodeURIComponent(studio) : "");
  const openDot = (project, trigger) => dispatchEvent(new CustomEvent("gm:dot-open", { detail: { project, trigger } }));
  const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });
  const KIND_LABELS = { app: "Uygulama", site: "Web Sitesi", game: "Oyun" };
  const PLATFORM_LABELS = { mobil: "Mobil", web: "Web", masaustu: "Masaüstü" };
  const GOAL_CARDS = [
    { kind: "app", title: "Uygulama", sub: "Mobil & SaaS", starter: "Emlakçılar için portföy, müşteri takibi ve randevu planlama mobil uygulaması oluştur" },
    { kind: "site", title: "Web Sitesi", sub: "Vitrin & Marka", starter: "Modern mimarlık ve tasarım stüdyosu için kurumsal web sitesi oluştur" },
    { kind: "game", title: "Oyun", sub: "Etkileşimli", starter: "Akıcı skor tablosu ve seviye sistemli tarayıcı mini oyunu oluştur" }
  ];
  const closeVoice = connection => {
    if (!connection) return;
    clearTimeout(connection.timeout);
    connection.abort.abort();
    connection.stream?.getTracks().forEach(track => track.stop());
    connection.channel?.close();
    connection.peer?.close();
  };

  window.GitmappDot = function ({ React, html, Icon, api, Questions, device, onEvent, apiBase = "", getToken, templates = [], onNavigate }) {
    const { useEffect, useRef, useState } = React;
    const stageMod = window.GitmappDotStage ? window.GitmappDotStage({ React, html, Icon, api, templates, onNavigate }) : null;
    const DotFloatingNotice = stageMod?.DotFloatingNotice;
    const DotStage = stageMod?.DotStage;

    function DotMark({ size = 18 }) {
      return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9.25" stroke="currentColor" stroke-width="1.4" stroke-opacity=".35"/>
        <path d="M12 4.6c.58 3.62 3.78 6.82 7.4 7.4-3.62.58-6.82 3.78-7.4 7.4-.58-3.62-3.78-6.82-7.4-7.4 3.62-.58 6.82-3.78 7.4-7.4Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="12" cy="12" r="1.8" fill="currentColor"/>
      </svg>`;
    }

    function DotGoalIcon({ kind, size = 17 }) {
      if (kind === "site") {
        return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
          <rect x="3" y="4.5" width="18" height="15" rx="3.2" stroke="currentColor" stroke-width="1.65"/>
          <path d="M3 9.2h18" stroke="currentColor" stroke-width="1.5"/>
          <circle cx="6.2" cy="6.85" r=".9" fill="currentColor"/>
          <circle cx="9.1" cy="6.85" r=".9" fill="currentColor"/>
          <path d="M7.5 13.5h9M7.5 16.3h5.2" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
        </svg>`;
      }
      if (kind === "game") {
        return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
          <path d="M6.8 8.5h10.4a4.2 4.2 0 0 1 4.1 4.95l-.65 3.6a2.4 2.4 0 0 1-4.18 1.13L14.9 16.5H9.1l-1.57 1.68a2.4 2.4 0 0 1-4.18-1.13l-.65-3.6A4.2 4.2 0 0 1 6.8 8.5Z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>
          <path d="M8.5 11.2v3.2M6.9 12.8h3.2" stroke="currentColor" stroke-width="1.65" stroke-linecap="round"/>
          <circle cx="15.8" cy="12" r=".95" fill="currentColor"/>
          <circle cx="17.8" cy="13.7" r=".95" fill="currentColor"/>
        </svg>`;
      }
      return html`<svg viewBox="0 0 24 24" width=${size} height=${size} fill="none" aria-hidden="true" focusable="false">
        <rect x="6" y="2.8" width="12" height="18.4" rx="3" stroke="currentColor" stroke-width="1.65"/>
        <path d="M10.2 5.6h3.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
        <rect x="8.6" y="8.4" width="6.8" height="4.4" rx="1.2" stroke="currentColor" stroke-width="1.4"/>
        <path d="M8.8 15.8h6.4" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"/>
      </svg>`;
    }

    function DotVoiceBars() {
      return html`<svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden="true" focusable="false">
        <rect x="3.5" y="7" width="2.4" height="6" rx="1.2" fill="currentColor"/>
        <rect x="8.8" y="3.5" width="2.4" height="13" rx="1.2" fill="currentColor"/>
        <rect x="14.1" y="6" width="2.4" height="8" rx="1.2" fill="currentColor"/>
      </svg>`;
    }

    function renderInlineText(line) {
      const parts = String(line || "").split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return parts.map((part, idx) => {
        if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) {
          return html`<strong key=${idx}>${part.slice(2, -2)}</strong>`;
        }
        if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
          return html`<code key=${idx} class="gm-dot-code">${part.slice(1, -1)}</code>`;
        }
        return part;
      });
    }

    function DotMessageBody({ text }) {
      const lines = String(text || "").split(/\r?\n/);
      const blocks = [];
      let list = null;
      let para = [];
      const flushPara = () => {
        if (!para.length) return;
        blocks.push({ type: "p", text: para.join("\n") });
        para = [];
      };
      const flushList = () => {
        if (!list) return;
        blocks.push(list);
        list = null;
      };
      for (const line of lines) {
        const trimmed = line.trim();
        const ulMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);
        const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
        if (ulMatch) {
          flushPara();
          if (!list || list.type !== "ul") { flushList(); list = { type: "ul", items: [] }; }
          list.items.push(ulMatch[1]);
        } else if (olMatch) {
          flushPara();
          if (!list || list.type !== "ol") { flushList(); list = { type: "ol", items: [] }; }
          list.items.push(olMatch[1]);
        } else if (!trimmed) {
          flushPara();
          flushList();
        } else {
          flushList();
          para.push(line);
        }
      }
      flushPara();
      flushList();
      if (!blocks.length) return html`<p>${text}</p>`;
      return html`<div class="gm-dot-rich">${blocks.map((block, idx) => {
        if (block.type === "ul") return html`<ul key=${idx}>${block.items.map((item, j) => html`<li key=${j}>${renderInlineText(item)}</li>`)}</ul>`;
        if (block.type === "ol") return html`<ol key=${idx}>${block.items.map((item, j) => html`<li key=${j}>${renderInlineText(item)}</li>`)}</ol>`;
        return html`<p key=${idx}>${renderInlineText(block.text)}</p>`;
      })}</div>`;
    }

    function DotButton({ project, compact = false }) {
      return html`<button type="button" class=${compact ? "composer-mic gm-dot-launch" : "btn ghost gm-dot-launch"}
        aria-label="Dot ile konuş" title="Dot ile konuş" onClick=${e => openDot(project, e.currentTarget)}>
        <${Icon} n="headphones" s=${16}/> ${!compact && "Dot ile konuş"}
      </button>`;
    }

    function DotHost({ user, studio, openCall }) {
      const [open, setOpen] = useState(false);
      const [projects, setProjects] = useState(null);
      const [project, setProject] = useState("");
      const [studioSession, setStudioSession] = useState(null);
      const [liveScreen, setLiveScreen] = useState(null);
      const [reminder, setReminder] = useState("");
      const [error, setError] = useState("");
      const [notices, setNotices] = useState([]);
      const [stage, setStage] = useState({ open: false, view: "ozet", focusId: "", command: null });
      const [voiceStatus, setVoiceStatus] = useState("closed");
      const [talkNotice, setTalkNotice] = useState(null);
      const trigger = useRef(null);
      const stageContextRef = useRef(null);
      const voiceBridge = useRef({ announceNotice: null, sendContext: null, startVoice: null });
      const seenNotices = useRef(new Set());

      const dismiss = () => {
        setOpen(false);
        trigger.current?.focus();
      };

      const pushNotice = item => {
        if (!item?.id || seenNotices.current.has(item.id)) return;
        seenNotices.current.add(item.id);
        setNotices(prev => [item, ...prev.filter(n => n.id !== item.id)].slice(0, 12));
        if (voiceBridge.current.announceNotice) {
          voiceBridge.current.announceNotice(item);
        }
      };

      const openStage = (view = "ozet", opts = {}) => {
        setStage({
          open: true,
          view: view || "ozet",
          focusId: opts.focusId || "",
          command: opts.action || opts.draftPrefill || opts.topic ? {
            nonce: Date.now() + Math.random(),
            view: view || "ozet",
            action: opts.action || "",
            topic: opts.topic || "",
            draftPrefill: opts.draftPrefill || null
          } : null
        });
      };

      const dismissNotice = async (notice, status = "dismissed") => {
        if (!notice?.id) return;
        setNotices(prev => prev.filter(n => n.id !== notice.id));
        try { await api("POST", endpoint + "/notices/" + encodeURIComponent(notice.id) + "/ack", { status }); } catch { }
      };

      const handleNoticeAction = async (notice, actionId) => {
        if (!notice) return;
        if (actionId === "save_note") {
          try {
            await api("POST", endpoint + "/notes", {
              title: notice.title,
              body: notice.summary + (notice.detail ? "\n\n" + notice.detail : ""),
              tags: [notice.kind || "bildirim"],
              refKind: notice.refKind || "notice",
              refId: notice.refId || notice.id
            });
          } catch { }
          await dismissNotice(notice, "acted");
          openStage("notlar", { action: "yenile" });
          return;
        }
        if (actionId === "reply_mail" && notice.refId) {
          await dismissNotice(notice, "acted");
          try {
            const msg = (await api("GET", endpoint + "/mail/messages/" + encodeURIComponent(notice.refId))).message;
            openStage("mail", {
              focusId: msg.id,
              draftPrefill: {
                to: msg.from,
                subject: /^re:/i.test(msg.subject) ? msg.subject : "Re: " + msg.subject,
                body: "",
                replyToId: msg.id
              }
            });
          } catch {
            openStage("mail");
          }
          return;
        }
        if (actionId === "remind") {
          await dismissNotice(notice, "acted");
          setTalkNotice({ ...notice, preset: "Bu bildirimi bana ne zaman hatırlatmanı istersin? (" + notice.title + ")" });
          setOpen(true);
          return;
        }
        await dismissNotice(notice, "read");
        if (notice.kind === "mail" || actionId === "open_mail") openStage("mail", { focusId: notice.refId || "" });
        else if (notice.kind === "reminder" || actionId === "open_reminders") openStage("notlar");
        else openStage("ozet");
      };

      const handleNoticeTalk = notice => {
        setTalkNotice(notice);
        setOpen(true);
        if (voiceBridge.current.announceNotice && voiceStatus !== "closed") {
          voiceBridge.current.announceNotice(notice);
        }
      };

      useEffect(() => {
        const reveal = event => {
          if (event.detail?.project !== undefined) setProject(event.detail.project || "");
          else setProject("");
          setStudioSession(studio.current());
          setLiveScreen(studio.describe ? studio.describe() : null);
          trigger.current = event.detail?.trigger || document.activeElement;
          setOpen(true);
          onEvent?.("open");
        };
        const openStageEv = event => openStage(event.detail?.view || "ozet", event.detail || {});
        const fromNotification = () => {
          const hash = location.hash.slice(1);
          const params = new URLSearchParams(hash.split("?")[1] || "");
          const mailReturn = params.get("dotMail");
          if (mailReturn) {
            params.delete("dotMail");
            history.replaceState(null, "", "#" + hash.split("?")[0] + (params.size ? "?" + params : ""));
            openStage("mail", { action: "yenile" });
          }
          const id = params.get("dot");
          if (!id || !/^[A-Za-z0-9_-]{8,128}$/.test(id)) return;
          trigger.current = null;
          setReminder(id);
          setOpen(true);
          params.delete("dot");
          history.replaceState(null, "", "#" + hash.split("?")[0] + (params.size ? "?" + params : ""));
        };
        addEventListener("gm:dot-open", reveal);
        addEventListener("gm:dot-stage", openStageEv);
        addEventListener("hashchange", fromNotification);
        fromNotification();
        return () => {
          removeEventListener("gm:dot-open", reveal);
          removeEventListener("gm:dot-stage", openStageEv);
          removeEventListener("hashchange", fromNotification);
        };
      }, []);

      // Proaktif 3B bildirim akışı (SSE + ilk okunmamış yükleme)
      useEffect(() => {
        const ctrl = new AbortController();
        let retryTimer = null;
        api("GET", endpoint + "/notices", undefined, ctrl.signal).then(res => {
          if (ctrl.signal.aborted) return;
          const list = res?.notices || [];
          for (const item of list) seenNotices.current.add(item.id);
          if (list.length) setNotices(list.slice(0, 6));
        }).catch(() => {});

        const connectStream = async () => {
          if (ctrl.signal.aborted) return;
          try {
            const tok = typeof getToken === "function" ? getToken() : "";
            const response = await fetch((apiBase || "") + endpoint + "/events", {
              headers: { Accept: "text/event-stream", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
              signal: ctrl.signal
            });
            if (!response.ok || !response.body) throw new Error("SSE");
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buf = "", evName = "";
            while (!ctrl.signal.aborted) {
              const { value, done } = await reader.read();
              if (done) break;
              buf += decoder.decode(value, { stream: true });
              let sep;
              while ((sep = buf.indexOf("\n\n")) >= 0) {
                const block = buf.slice(0, sep);
                buf = buf.slice(sep + 2);
                evName = "";
                let dataStr = "";
                for (const line of block.split(/\r?\n/)) {
                  if (line.startsWith("event:")) evName = line.slice(6).trim();
                  else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
                }
                if (evName === "notice" && dataStr) {
                  try { pushNotice(JSON.parse(dataStr)); } catch { }
                } else if (evName === "notice_ack" && dataStr) {
                  try {
                    const ack = JSON.parse(dataStr);
                    if (ack?.id) setNotices(prev => prev.filter(n => n.id !== ack.id));
                  } catch { }
                }
              }
            }
          } catch { /* yeniden dene */ }
          if (!ctrl.signal.aborted) retryTimer = setTimeout(connectStream, 12000);
        };
        connectStream();
        return () => {
          clearTimeout(retryTimer);
          ctrl.abort();
        };
      }, [user.id]);

      useEffect(() => {
        if (!open) return;
        const syncLive = () => {
          const cur = studio.current();
          const desc = studio.describe ? studio.describe() : null;
          setStudioSession(prev => prev?.id === cur?.id && prev?.title === cur?.title && prev?.busy === cur?.busy && prev?.hasDocument === cur?.hasDocument ? prev : cur);
          setLiveScreen(prev => JSON.stringify(prev) === JSON.stringify(desc) ? prev : desc);
        };
        syncLive();
        const timer = setInterval(syncLive, 1200);
        addEventListener("hashchange", syncLive);
        return () => {
          clearInterval(timer);
          removeEventListener("hashchange", syncLive);
        };
      }, [open, studio]);
      useEffect(() => {
        if (!open) return;
        const request = new AbortController();
        api("GET", "/api/agent/projects", undefined, request.signal).then(result => {
          setProjects(result.projects);
          setProject(id => result.projects.some(p => p.id === id) ? id : "");
          setError("");
        }).catch(error => { if (!request.signal.aborted) setError(error.message); });
        return () => request.abort();
      }, [open]);
      // v6.116.0 — Dot Koruyucu: panel kapalıyken de Stüdyo işlerini izler. Hata olunca kendisi yeniden dener, gerekirse
      // modeli Neon Orkestratör'e (otomatik) çevirir; kredi/anahtar/yetki gibi insan kararı isteyen durumda Dot'u açıp sorar.
      const guardian = useRef({ state: {}, timer: null });
      const [guardCard, setGuardCard] = useState(null);
      const studioLive = useRef(studio); studioLive.current = studio;
      useEffect(() => {
        const G = window.GitmappDotGuardian;
        const studio = { current: () => studioLive.current.current(), describe: () => studioLive.current.describe?.(), retry: id => studioLive.current.retry?.(id), switchModel: () => studioLive.current.switchModel?.() };
        if (!G) return;
        const say = (title, summary, priority = "important") => pushNotice({ id: "guardian-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), kind: "guardian", priority, title, summary });
        const onRun = event => {
          const { session, run } = event.detail || {};
          if (!G.enabled() || !run || !session || studio.current()?.id !== session) return;
          let policy = "auto"; try { policy = localStorage.getItem("gmDotPolicy") || "auto"; } catch { }
          const choice = window.__gmStudio?.modelChoice || {};
          const d = G.decide(run, guardian.current.state, { auto: policy === "auto", provider: window.__gmStudio?.provider || "gitmapp", autoModel: !!choice.autoModel });
          guardian.current.state = d.state;
          if (d.type === "none") return;
          onEvent?.("guardian_" + d.type);
          if (d.type === "recovered") { say("Dot Koruyucu işi kurtardı", d.note, "normal"); return; }
          if (d.type === "exhausted") { void escalate(run, d.note); return; }
          if (d.type === "ask") {
            say("Onayın gerekiyor", d.note, "urgent");
            setStudioSession(studio.current()); setLiveScreen(studio.describe() || null); setOpen(true);
            return;
          }
          say("Dot Koruyucu devrede", d.note);
          clearTimeout(guardian.current.timer);
          guardian.current.timer = setTimeout(async () => {
            if (studio.current()?.id !== session) return;
            if (d.type === "switch_retry" && !studio.switchModel?.()) guardian.current.state = { ...guardian.current.state, switched: true };
            await new Promise(r => setTimeout(r, 120));
            const result = await studio.retry?.(session).catch(() => null);
            if (!result || result.ok === false) onEvent?.("guardian_retry_failed");
          }, 1500);
        };
        addEventListener("gm:studio-run", onRun);
        return () => { removeEventListener("gm:studio-run", onRun); clearTimeout(guardian.current.timer); };
      }, [user.id]);
      // v6.117.0 — Denemeler tükenince Dot sıradaki adımı kendisi başlatır: Kod Ajanı'na devir, adımlara bölme ya da kontrol.
      // Auto kipte 10 sn geri sayım (Vazgeç ile durur); Onaylı kipte yalnız düğme. Birleştirme/yayın burada yok.
      const escalate = async (run, note) => {
        const G = window.GitmappDotGuardian, live = studioLive.current;
        const ctx = live.escalationContext?.() || {};
        let project = null;
        if (ctx.repo) {
          try { project = (await api("GET", "/api/agent/projects")).projects?.find(p => p.repo === ctx.repo) || null; } catch { }
        }
        let policy = "auto"; try { policy = localStorage.getItem("gmDotPolicy") || "auto"; } catch { }
        const step = G.escalation({ run, request: ctx.request, hasDocument: ctx.hasDocument, project, auto: policy === "auto" });
        onEvent?.("guardian_escalate_" + (step?.kind || "none"));
        if (!step) {
          pushNotice({ id: "guardian-" + Date.now().toString(36), kind: "guardian", priority: "urgent", title: "Dot yardım için hazır", summary: note + " İsteği küçültmeyi ya da başka bir yol seçmeyi birlikte konuşalım." });
          setOpen(true);
          return;
        }
        setGuardCard({ ...step, id: Date.now().toString(36), session: live.current()?.id || null, project, reason: note, left: step.countdown, state: "waiting" });
      };
      const runGuardStep = async card => {
        const live = studioLive.current;
        setGuardCard(c => c && c.id === card.id ? { ...c, state: "running", left: 0 } : c);
        onEvent?.("guardian_step_" + card.kind);
        try {
          if (card.kind === "handoff") {
            const id = "guard-" + card.id + Math.random().toString(36).slice(2, 8);
            await api("POST", endpoint + "/work", { project: card.project.id, id, text: card.text });
            setProject(card.project.id); setOpen(true);
          } else if (card.kind === "split") {
            if (live.current()?.id !== card.session) throw new Error("Stüdyo oturumu değişti.");
            const r = await live.split?.(card.text);
            if (!r || r.ok === false) throw new Error(r?.error || "Adımlara bölme başlatılamadı.");
          } else if (card.kind === "review") {
            await live.configure?.("kontrol_et");
          }
          setGuardCard(c => c && c.id === card.id ? { ...c, state: "done" } : c);
          setTimeout(() => setGuardCard(c => c && c.id === card.id ? null : c), 6000);
        } catch (error) {
          setGuardCard(c => c && c.id === card.id ? { ...c, state: "failed", error: error?.message || "Başlatılamadı." } : c);
        }
      };
      useEffect(() => {
        if (!guardCard || guardCard.state !== "waiting" || !guardCard.countdown) return;
        if (guardCard.left <= 0) { void runGuardStep(guardCard); return; }
        const t = setTimeout(() => setGuardCard(c => c && c.id === guardCard.id && c.state === "waiting" ? { ...c, left: c.left - 1 } : c), 1000);
        return () => clearTimeout(t);
      }, [guardCard?.id, guardCard?.left, guardCard?.state]);
      const guardianCard = guardCard && html`<div class="gm-dot-float-wrap is-bottom" role="region" aria-label="Dot Koruyucu sonraki adım">
        <article class="gm-dot-float is-important gm-guard-card" aria-live="polite">
          <div class="gm-dot-float-top">
            <span class="gm-dot-float-pill"><${Icon} n="sparkles" s=${13}/> Koruyucu</span>
            <span class="gm-dot-float-title">${guardCard.state === "done" ? "Başlatıldı" : guardCard.state === "failed" ? "Başlatılamadı" : guardCard.state === "running" ? "Başlatılıyor…" : guardCard.label}</span>
            <button type="button" class="btn g s" aria-label="Kartı kapat" onClick=${() => setGuardCard(null)}><${Icon} n="x" s=${15}/></button>
          </div>
          <p class="gm-dot-float-summary">${guardCard.reason}</p>
          <p class="gm-dot-float-summary">${guardCard.state === "failed" ? guardCard.error : guardCard.state === "done" ? (guardCard.kind === "handoff" ? "Kod Ajanı kendi dalında çalışıyor; ilerlemeyi ve PR'ı Dot panelinde görürsün. Birleştirme ve yayın yalnız senin onayınla." : guardCard.kind === "split" ? "Ajan modu adım listesini hazırlıyor; listeyi onaylayınca sırayla uygulanır." : "Kontrol başladı; sonucu Stüdyo'da göreceksin.") : guardCard.note}</p>
          ${guardCard.state === "waiting" && html`<div class="gm-dot-float-actions">
            <button type="button" class="btn s" onClick=${() => runGuardStep(guardCard)}>${guardCard.label}${guardCard.countdown ? " (" + guardCard.left + ")" : ""}</button>
            <button type="button" class="btn g s" onClick=${() => { onEvent?.("guardian_step_cancel"); setGuardCard(null); }}>Vazgeç</button>
          </div>`}
          ${guardCard.state === "failed" && html`<div class="gm-dot-float-actions">
            <button type="button" class="btn s" onClick=${() => { setGuardCard(null); setOpen(true); }}><${Icon} n="headphones" s=${14}/> Dot ile konuş</button>
          </div>`}
        </article>
      </div>`;
      const activeNotice = notices[0] || null;
      const stageApi = {
        openStage,
        stageContextRef,
        activeNotice,
        dismissNotice,
        voiceBridge,
        onVoiceStatus: setVoiceStatus,
        talkNotice,
        clearTalkNotice: () => setTalkNotice(null),
        templateCount: Array.isArray(templates) ? templates.length : 0
      };

      return html`
        ${DotFloatingNotice && activeNotice && html`<${DotFloatingNotice}
          notice=${activeNotice}
          voiceOpen=${voiceStatus !== "closed"}
          onDismiss=${dismissNotice}
          onAction=${handleNoticeAction}
          onTalk=${handleNoticeTalk}
        />`}
        ${guardianCard}
        ${DotStage && html`<${DotStage}
          open=${stage.open}
          initialView=${stage.view}
          focusId=${stage.focusId}
          command=${stage.command}
          voiceStatus=${voiceStatus}
          onClose=${() => setStage(s => ({ ...s, open: false }))}
          onOpenDot=${() => setOpen(true)}
          onNoticeCreated=${n => pushNotice(n)}
          onContextChange=${ctx => {
            stageContextRef.current = ctx;
            voiceBridge.current.sendContext?.(ctx);
          }}
        />`}
        ${open && html`<${DotPanel} key=${user.id + ":" + (project || "live")} project=${project} projects=${projects}
          studio=${project ? null : studioSession} liveScreen=${liveScreen} studioBridge=${studio} setProject=${setProject} reminder=${reminder} clearReminder=${() => setReminder("")} close=${dismiss} hostError=${error}
          stageApi=${stageApi} templates=${templates} openCall=${() => { dismiss(); openCall(); }}/>`}
      `;
    }

    function DotPanel({ project, projects, setProject, reminder, clearReminder, close, hostError, studio, liveScreen, studioBridge, openCall, stageApi, templates = [] }) {
      const [snapshot, setSnapshot] = useState(null), [messages, setMessages] = useState([]);
      const [status, setStatus] = useState("closed"), [muted, setMuted] = useState(false);
      const [draft, setDraft] = useState(""), [pending, setPending] = useState(null);
      const [proposal, setProposal] = useState(null), [remindersOpen, setRemindersOpen] = useState(!!reminder);
      const [templatesOpen, setTemplatesOpen] = useState(false), [tplKind, setTplKind] = useState("all"), [tplQuery, setTplQuery] = useState("");
      const [selectedGoal, setSelectedGoal] = useState(null);
      const [manual, setManual] = useState(false), [title, setTitle] = useState(""), [when, setWhen] = useState("");
      const [notice, setNotice] = useState(""), [error, setError] = useState(""), [unlockAudio, setUnlockAudio] = useState(false);
      const [pushSetup, setPushSetup] = useState(null);
      const [voiceFailed, setVoiceFailed] = useState(false);
      const [docked, setDocked] = useState(() => { try { return localStorage.getItem("gmDotDocked") === "1"; } catch { return false; } });
      const [policy, setPolicy] = useState(() => { try { return localStorage.getItem("gmDotPolicy") || "auto"; } catch { return "auto"; } });
      const [guard, setGuard] = useState(() => window.GitmappDotGuardian?.enabled() ?? false);
      const [sysCtx, setSysCtx] = useState(null);
      useEffect(() => {
        const rootEl = document.documentElement;
        if (docked) rootEl.dataset.gmDotDocked = "1";
        else delete rootEl.dataset.gmDotDocked;
        try { window.dispatchEvent(new CustomEvent("gm:right-panel-state", { detail: { open: docked, source: "dot" } })); } catch {}
        return () => {
          delete rootEl.dataset.gmDotDocked;
          try { window.dispatchEvent(new CustomEvent("gm:right-panel-state", { detail: { open: false, source: "dot" } })); } catch {}
        };
      }, [docked]);
      const [liveCheck, setLiveCheck] = useState(null);
      const voice = useRef(null), audio = useRef(null), log = useRef(null), panel = useRef(null);
      const lifetime = useRef(null), work = useRef(null), working = useRef(false), latestMessages = useRef([]);
      const inputTimes = useRef(new Map());
      const followLog = useRef(true), stateRequest = useRef(0), reminderTarget = useRef(reminder);
      const sentStudioProposals = useRef(new Set());
      const proposalRef = useRef(null), policyRef = useRef(policy), recovery = useRef({ attempts: 0, timer: null });
      const [countdown, setCountdown] = useState(0);
      const [menu, setMenu] = useState(null);
      const composer = useRef(null), ctxBtnRef = useRef(null), ctxListRef = useRef(null);
      useEffect(() => {
        if (!menu) return;
        const onDown = event => { if (!event.target.closest?.(".gm-dot-menu-wrap, .gm-dot-ctx-wrap")) setMenu(null); };
        document.addEventListener("pointerdown", onDown);
        return () => document.removeEventListener("pointerdown", onDown);
      }, [menu]);
      useEffect(() => {
        if (menu !== "context") return;
        requestAnimationFrame(() => {
          const selected = ctxListRef.current?.querySelector('[aria-selected="true"]');
          selected?.focus({ preventScroll: true });
        });
      }, [menu]);
      useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 8000);
        return () => clearTimeout(timer);
      }, [notice]);
      proposalRef.current = proposal;
      policyRef.current = policy;
      const studioRef = useRef(studio); studioRef.current = studio;
      const liveScreenRef = useRef(liveScreen); liveScreenRef.current = liveScreen;
      const lastVoiceScreenKey = useRef("");
      if (reminder) reminderTarget.current = reminder;
      const ready = ["ready", "listening", "speaking"].includes(status);
      const voiceAvailable = !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection === "function";
      const pushAvailable = device.notifySupported() && "PushManager" in window;
      const context = { project, studio: studio?.id, studioTitle: studio?.title };
      const toggleDocked = () => setDocked(prev => { const next = !prev; try { localStorage.setItem("gmDotDocked", next ? "1" : "0"); } catch {} return next; });
      const togglePolicy = () => setPolicy(prev => { const next = prev === "auto" ? "approved" : "auto"; try { localStorage.setItem("gmDotPolicy", next); } catch {} return next; });
      const request = (method, path, body, signal = lifetime.current?.signal) => api(method, endpoint + path, body, signal);
      const mergeMessages = items => {
        const previous = latestMessages.current;
        const combined = new Map(previous.map(message => [message.id, message]));
        for (const message of items) {
          const current = combined.get(message.id);
          if (current && (current.final && !message.final || current.text === message.text && current.final === message.final)) continue;
          combined.set(message.id, { ...current, ...message });
        }
        const next = [...combined.values()].sort((a, b) => a.at - b.at).slice(-65);
        if (next.length === previous.length && next.every((item, index) => item === previous[index])) return;
        latestMessages.current = next;
        setMessages(next);
      };
      const setWork = (result, fromState = false) => {
        if (!fromState) stateRequest.current++;
        const previous = work.current;
        work.current = result;
        if (project && result?.runId && previous?.runId !== result.runId) {
          dispatchEvent(new CustomEvent("gm:dot-work", { detail: { project, id: result.runId, title: result.title } }));
        }
        setSnapshot(old => old ? { ...old, work: result } : old);
        if (previous?.runId && previous.runId === result?.runId && previous.status !== result.status && active(previous.status) &&
          (!active(result.status) || result.status === "soru") && labels[result.status]) {
          announce("Kod Ajanı: " + labels[result.status]);
        }
      };
      const load = async signal => {
        const generation = ++stateRequest.current;
        const target = reminderTarget.current ? "&reminder=" + encodeURIComponent(reminderTarget.current) : "";
        const data = await request("GET", "/state" + query(project, studio?.id) + target, undefined, signal);
        if (signal?.aborted || generation !== stateRequest.current) return;
        setSnapshot(data);
        setWork(data.work, true);
        mergeMessages(data.messages.map(message => ({ ...message, final: true })));
        return data;
      };
      useEffect(() => {
        const controller = new AbortController();
        lifetime.current = controller;
        panel.current?.focus();
        let timer;
        const poll = async () => {
          try { await load(controller.signal); }
          catch (error) { if (!controller.signal.aborted) setError(error.message); }
          if (!controller.signal.aborted) timer = setTimeout(poll, active(work.current?.status) || work.current?.queued ? 2000 : 8000);
        };
        poll();
        const onPageHide = () => stopVoice();
        const onVisible = () => {
          if (!document.hidden && !controller.signal.aborted) load(controller.signal).catch(() => {});
        };
        addEventListener("pagehide", onPageHide);
        document.addEventListener("visibilitychange", onVisible);
        return () => {
          clearTimeout(timer);
          controller.abort();
          const connection = voice.current;
          voice.current = null;
          closeVoice(connection);
          removeEventListener("pagehide", onPageHide);
          document.removeEventListener("visibilitychange", onVisible);
        };
      }, []);
      useEffect(() => {
        if (!remindersOpen || !pushAvailable || pushSetup) return;
        const controller = new AbortController();
        const prepare = async () => {
          const registration = await navigator.serviceWorker.ready;
          if (controller.signal.aborted) return;
          const subscription = await registration.pushManager.getSubscription();
          const endpointQuery = subscription ? "?endpoint=" + encodeURIComponent(subscription.endpoint) : "";
          const { publicKey, subscribed } = await request("GET", "/push" + endpointQuery, undefined, controller.signal);
          const key = Uint8Array.from(atob(publicKey.replace(/-/g, "+").replace(/_/g, "/")), unit => unit.charCodeAt(0));
          if (!controller.signal.aborted) setPushSetup({ registration, key, subscription, subscribed });
        };
        prepare().catch(error => {
          if (!controller.signal.aborted) setPushSetup({ error: error.message || "Bildirim ayarları alınamadı." });
        });
        return () => controller.abort();
      }, [remindersOpen, pushAvailable, pushSetup]);
      useEffect(() => {
        if (reminder) load().catch(() => {});
      }, [reminder]);
      useEffect(() => {
        if (!reminder) return;
        setRemindersOpen(true);
        const scheduled = snapshot?.reminders.find(item => item.id === reminder);
        if (scheduled) {
          if (scheduled.project && scheduled.project !== project && projects?.some(item => item.id === scheduled.project)) {
            setProject(scheduled.project);
            return;
          }
          const item = document.getElementById("dot-reminder-" + reminder);
          item?.scrollIntoView({ block: "nearest" });
          item?.focus({ preventScroll: true });
          clearReminder();
        }
      }, [reminder, snapshot, projects]);
      useEffect(() => {
        const element = log.current;
        if (element && followLog.current) element.scrollTop = element.scrollHeight;
      }, [messages, pending]);
      const studioRunHandler = useRef(null);
      useEffect(() => {
        if (!studio) return;
        const listener = event => studioRunHandler.current?.(event.detail || {});
        addEventListener("gm:studio-run", listener);
        return () => {
          removeEventListener("gm:studio-run", listener);
          clearTimeout(recovery.current.timer);
        };
      }, [studio?.id]);
      const approveRef = useRef(null);
      useEffect(() => {
        const pendingItem = proposalRef.current;
        if (!studio || !pendingItem || pendingItem.kind === "reminder" || pendingItem.edited || policy !== "auto") { setCountdown(0); return; }
        let left = 5;
        setCountdown(left);
        const timer = setInterval(() => {
          left--;
          if (left > 0) { setCountdown(left); return; }
          clearInterval(timer);
          setCountdown(0);
          if (proposalRef.current?.id === pendingItem.id && !proposalRef.current.edited) approveRef.current?.(proposalRef.current);
        }, 1000);
        return () => clearInterval(timer);
      }, [proposal?.id, proposal?.edited, policy, studio?.id]);

      function send(connection, event) {
        if (connection?.channel?.readyState !== "open") return false;
        try { connection.channel.send(JSON.stringify(event)); } catch { return false; }
        if (event.type === "response.create") connection.responding = true;
        return true;
      }
      function respond(connection) {
        if (connection.responding || connection.listening || connection.pendingTools) connection.pendingResponse = true;
        else {
          connection.pendingResponse = false;
          send(connection, { type: "response.create" });
        }
      }
      function announce(text) {
        const connection = voice.current;
        if (connection?.channel?.readyState !== "open") return;
        connection.announcement = text;
        flushAnnouncement(connection);
      }
      function flushAnnouncement(connection) {
        if (!connection.announcement || connection.responding || connection.listening || connection.playing || connection.pendingTools) return;
        if (send(connection, { type: "response.create", response: {
          tools: [], tool_choice: "none",
          instructions: "Dot olarak Gitmapp’ten gelen şu durum bilgisini kısa ve doğal Türkçeyle kullanıcıya ilet: " + connection.announcement
        } })) connection.announcement = null;
      }
      function announceNotice(item) {
        const connection = voice.current;
        if (!item || connection?.channel?.readyState !== "open") return;
        send(connection, { type: "conversation.item.create", item: {
          type: "message", role: "user", content: [{
            type: "input_text",
            text: `[Ekrana 3B bildirim geldi · id=${item.id} · tur=${item.kind} · oncelik=${item.priority}] Başlık: ${item.title}. Özet: ${item.summary}`
          }]
        } });
        connection.announcement = `Ekrana yeni bir bildirim geldi: ${item.title}. ${item.summary}. Kullanıcıya kısa özet verip ne yapmak istediğini sor: yanıt taslağı yazayım mı, hatırlatayım mı yoksa notlarına mı kaydedeyim?`;
        flushAnnouncement(connection);
      }
      function sendScreenContext(ctx) {
        const connection = voice.current;
        if (!ctx || connection?.channel?.readyState !== "open") return;
        send(connection, { type: "conversation.item.create", item: {
          type: "message", role: "user", content: [{
            type: "input_text",
            text: `[Ekran bağlamı güncellendi] Görünüm: ${ctx.view}${ctx.title ? " · Başlık: " + ctx.title : ""}${ctx.selectedId ? " · Seçili öğe: " + ctx.selectedId : ""}${ctx.slideIndex != null ? " · Slayt #" + (ctx.slideIndex + 1) + (ctx.slideTitle ? " (" + ctx.slideTitle + ")" : "") : ""}`
          }]
        } });
      }
      useEffect(() => {
        stageApi?.onVoiceStatus?.(status);
        if (stageApi?.voiceBridge) {
          stageApi.voiceBridge.current = { announceNotice, sendContext: sendScreenContext };
        }
        return () => {
          if (stageApi?.voiceBridge) stageApi.voiceBridge.current = { announceNotice: null, sendContext: null };
        };
      }, [status]);
      useEffect(() => {
        const item = stageApi?.talkNotice;
        if (!item) return;
        if (item.preset) setDraft(item.preset);
        else setNotice("Aktif bildirim: " + item.title + " — sesle veya yazarak ne yapmak istediğini söyle.");
        if (voice.current?.channel?.readyState === "open") announceNotice(item);
        else if (snapshot?.voice && voiceAvailable && status === "closed") startVoice();
        stageApi.clearTalkNotice?.();
      }, [stageApi?.talkNotice?.id, snapshot?.voice]);
      function stopVoice(message = "") {
        const connection = voice.current;
        voice.current = null;
        closeVoice(connection);
        if (audio.current) audio.current.srcObject = null;
        setStatus("closed");
        setMuted(false);
        setUnlockAudio(false);
        if (message) {
          setVoiceFailed(true);
          setError(message);
        }
      }
      const saveMessage = async message => {
        mergeMessages([message]);
        try { await request("POST", "/messages", { ...message, ...context }); }
        catch (error) { if (!lifetime.current?.signal.aborted) setError("Sohbet geçmişi kaydedilemedi. " + error.message); }
      };
      useEffect(() => {
        const conn = voice.current;
        if (!conn || conn.channel?.readyState !== "open" || !liveScreen) return;
        const key = `${liveScreen.view}|${liveScreen.id || ""}|${liveScreen.title || ""}|${liveScreen.hasDocument ? 1 : 0}|${liveScreen.lastError || ""}`;
        if (key === lastVoiceScreenKey.current) return;
        lastVoiceScreenKey.current = key;
        send(conn, {
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [{ type: "input_text", text: "[Sistem ekran güncellemesi — yanıt vermeden bağlam olarak tut] " + JSON.stringify(liveScreen) }]
          }
        });
      }, [liveScreen, status]);

      const runStudioTaskNow = (text, kind = "app", forceNew = false, template = "") => {
        const clean = String(text || "").trim();
        if (clean.length < 4 && !template) { setError("Görevi biraz daha net yaz."); return { error: "Görev çok kısa." }; }
        if (clean.startsWith("/")) { setError("Stüdyo isteğini düz metinle yaz."); return { error: "Düz metin kullan." }; }
        setError("");
        const cur = studioBridge.current();
        const signal = lifetime.current?.signal;
        if (forceNew || !cur) {
          if (typeof studioBridge.startNew === "function") {
            const started = studioBridge.startNew({ prompt: clean, kind, template });
            setNotice(started?.message || "Yeni proje Stüdyo’da başlatıldı.");
            return { state: "baslatildi", mode: "new_project", message: started?.message || "Yeni proje Stüdyo’da başlatıldı." };
          }
        }
        setNotice("İstek Stüdyo akışına gönderildi.");
        studioBridge.run(cur?.id || null, clean, { kind }).then(result => {
          if (signal?.aborted) return;
          setNotice(result?.message || (result ? "Stüdyo yanıtı akışta hazır." : "Stüdyo isteği tamamlanamadı. Durumu akıştan kontrol et."));
          const update = { queued: "Stüdyo isteği sıraya eklendi.", waiting_connection: "Stüdyo bağlantı bekliyor.",
            waiting_approval: "Stüdyo akışında onay bekleniyor." };
          announce(update[result?.status] || (result ? "Stüdyo yanıtı akışta hazır." : "Stüdyo isteği tamamlanamadı. Durumu akıştan kontrol et."));
        }).catch(err => { if (!signal?.aborted) setError(err.message); });
        return { state: "gonderildi", mode: cur ? "active_studio" : "new_project", message: "Görev Stüdyo’da başlatıldı." };
      };

      const executePendingProposal = async () => {
        const p = proposalRef.current;
        if (!p) return { state: "yok", message: "Şu an onay bekleyen bir görev yok." };
        if (p.kind === "reminder") {
          await approveReminder();
          return { state: "kaydedildi", message: "Hatırlatma kaydedildi." };
        }
        if (p.kind === "note") {
          await approveNote();
          return { state: "kaydedildi", message: "Not kaydedildi." };
        }
        if (p.kind === "mail_draft") {
          return { state: "onay_gerekli", message: "E-posta gönderimi güvenlik gereği ekrandaki 'Onayla ve Gönder' düğmesiyle onaylanır." };
        }
        if (p.kind === "new_project" || !project) {
          const text = String(p.text || "").trim();
          setProposal(null);
          if (draft.trim() === text) setDraft("");
          return runStudioTaskNow(text, p.targetKind || "app", p.kind === "new_project", p.template || "");
        }
        await approve();
        return { state: "baslatildi", message: "Görev Kod Ajanı’na gönderildi." };
      };

      async function callTool(item) {
        let args;
        try { args = JSON.parse(item.arguments || "{}"); } catch { return { error: "İstek okunamadı. Tekrar sor." }; }
        const isAuto = policyRef.current === "auto";
        if (item.name === "ekran_durumu") {
          const desc = studioBridge.describe ? studioBridge.describe() : { view: "ana", studioOpen: !!studioRef.current };
          return {
            screen: desc,
            policy: policyRef.current,
            pendingProposal: proposalRef.current ? { kind: proposalRef.current.kind || "work", text: proposalRef.current.text || proposalRef.current.title } : null,
            codeWork: work.current ? { status: work.current.status, title: work.current.title, step: work.current.step, error: work.current.error || null } : null
          };
        }
        if (item.name === "yeni_proje_baslat") {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          if (text.length < 8) return { error: "Üretilecek projeyi biraz daha netleştir." };
          const kind = ["app", "site", "game"].includes(args?.kind) ? args.kind : "app";
          const template = typeof args?.template === "string" ? args.template.trim() : "";
          if (isAuto) {
            return runStudioTaskNow(text, kind, true, template);
          }
          setProposal({ id: crypto.randomUUID(), kind: "new_project", targetKind: kind, template, text });
          return { state: "onay_bekliyor", message: "Yeni proje önerisi ekranda hazır. Onay verirsen hemen Stüdyo’da başlatacağım." };
        }
        if (item.name === "studyo_oner") {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          if (text.length < 8) return { error: "Görevi daha ayrıntılı netleştir." };
          if (isAuto) {
            return runStudioTaskNow(text, "app", !studioBridge.current());
          }
          setProposal({ id: crypto.randomUUID(), kind: studioBridge.current() ? "work" : "new_project", targetKind: "app", text });
          return { state: "onay_bekliyor", message: "Görev ekranda onay bekliyor. 'Onay verdim' diyebilir veya düğmeye basabilirsin." };
        }
        if (item.name === "studyo_ayar") {
          const act = String(args?.action || "");
          if (typeof studioBridge.configure === "function") {
            const res = await studioBridge.configure(act);
            if (res?.message) setNotice(res.message);
            return res || { state: "tamam", action: act };
          }
          return { error: "Bu Stüdyo kontrolü desteklenmiyor." };
        }
        if (item.name === "onayla_ve_baslat") {
          return await executePendingProposal();
        }
        if (item.name === "ekran_ac") {
          const view = String(args?.view || "").trim();
          const label = String(args?.label || view + " açılıyor");
          if (view && window.GitmappDotBridge) {
            await window.GitmappDotBridge.runActions([{ type: "navigate", view, label }]);
            return { state: "acildi", view };
          }
          return { error: "Geçerli bir ekran adı belirt." };
        }
        if (item.name === "kod_oner" && project) {
          const text = typeof args?.text === "string" ? args.text.trim().slice(0, 4000) : "";
          if (text.length < 8) return { error: "Görevi daha ayrıntılı netleştir." };
          setProposal({ id: crypto.randomUUID(), kind: "work", text });
          return { state: "onay_bekliyor", message: "Kod Ajanı görevi onay bekliyor. 'Onay verdim' diyebilir veya düğmeye basabilirsin." };
        }
        if (item.name === "kod_durumu" && project) {
          const result = await request("GET", "/work" + query(project));
          setWork(result);
          return { state: labels[result.status] || "Henüz iş yok", step: result.step || "", error: result.error || null,
            queued: result.queued?.status === "queued",
            questions: (result.questions || []).map(question => question.question).slice(0, 3) };
        }
        if (item.name === "studyo_durumu") {
          const curStudio = studioRef.current;
          const live = curStudio ? studioBridge.live?.(curStudio.id) : null;
          const desc = studioBridge.describe ? studioBridge.describe() : null;
          return { state: studioBridge.status(curStudio?.id), busy: !!live?.busy, lastRun: live?.lastRun || null, recent: live?.recent || [], screen: desc };
        }
        if (item.name === "studyo_yeniden_dene") {
          const curStudio = studioRef.current;
          if (!curStudio) return { error: "Açık bir Stüdyo oturumu yok." };
          const live = studioBridge.live?.(curStudio.id);
          if (live?.busy) return { state: "Stüdyo zaten çalışıyor" };
          if (!retryAllowed(live?.lastRun)) return { error: live?.lastRun?.status === "error" ? "Bu hata yeniden denemeyle çözülmez: " + (live.lastRun.error || "") : "Yeniden denenecek başarısız bir iş yok." };
          void retryStudio("Sesli istekle");
          return { state: "yeniden_deneniyor" };
        }
        if (item.name === "oneriyi_onayla") {
          const pendingItem = proposalRef.current;
          if (!pendingItem) return { error: "Ekranda bekleyen bir öneri yok." };
          if (pendingItem.kind === "mail_draft") return { state: "insan_onayi_gerekli", message: "E-posta gönderimi için ekrandaki 'Onayla ve Gönder' düğmesine dokunmalısın." };
          approveCurrent(pendingItem);
          return { state: "onaylandi", kind: pendingItem.kind || "work" };
        }
        if (item.name === "hatirlatma_ekle") {
          const result = await request("POST", "/reminders", { ...context, id: item.call_id, title: args?.title, at: args?.at });
          setRemindersOpen(true);
          load().catch(() => {});
          return { state: "kaydedildi", title: result.title, at: date.format(result.due) };
        }
        if (item.name === "mail_kutusu_getir") {
          const folder = String(args?.klasor || "ozet");
          const qStr = args?.arama ? "&q=" + encodeURIComponent(args.arama) : "";
          const data = await request("GET", "/mail/inbox?folder=" + encodeURIComponent(folder) + qStr);
          stageApi?.openStage("mail", { action: "yenile" });
          return {
            brifing: data.briefing,
            ozet: data.summary,
            postalar: (data.messages || []).slice(0, 8).map(m => ({ id: m.id, gonderen: m.from, konu: m.subject, kategori: m.category, ozet: m.summary || m.snippet, okunmadi: m.unread }))
          };
        }
        if (item.name === "mail_oku") {
          const data = await request("GET", "/mail/messages/" + encodeURIComponent(String(args?.id || "")));
          stageApi?.openStage("mail", { focusId: data.message.id });
          return { id: data.message.id, gonderen: data.message.from, konu: data.message.subject, kategori: data.message.category, ozet: data.message.summary, icerik: String(data.message.body || "").slice(0, 1800) };
        }
        if (item.name === "mail_yanit_taslagi") {
          const created = await request("POST", "/mail/drafts", {
            to: args?.alici, subject: args?.konu, body: args?.icerik, replyToId: args?.yanitlanan_id || ""
          });
          setProposal({ kind: "mail_draft", id: created.draft.id, to: created.draft.to, subject: created.draft.subject, body: created.draft.body });
          stageApi?.openStage("mail", { draftPrefill: created.draft });
          return { state: "onay_bekliyor", id: created.draft.id, message: "E-posta taslağı ekranda onay bekliyor." };
        }
        if (item.name === "not_kaydet") {
          const created = await request("POST", "/notes", { title: args?.baslik, body: args?.icerik, tags: args?.etiketler || "" });
          stageApi?.openStage("notlar", { action: "yenile" });
          return { state: "kaydedildi", id: created.note.id, baslik: created.note.title };
        }
        if (item.name === "notlari_getir") {
          const qs = args?.arama ? "?q=" + encodeURIComponent(args.arama) : "";
          const data = await request("GET", "/notes" + qs);
          stageApi?.openStage("notlar");
          return { toplam: (data.notes || []).length, notlar: (data.notes || []).slice(0, 8).map(n => ({ id: n.id, baslik: n.title, icerik: n.body.slice(0, 200), etiketler: n.tags })) };
        }
        if (item.name === "uygulama_envanteri") {
          const scope = String(args?.kapsam || "all");
          const data = await request("GET", "/inventory?scope=" + encodeURIComponent(scope));
          stageApi?.openStage(scope === "mail" ? "mail" : scope === "all" ? "ozet" : "envanter", { action: "yenile" });
          return {
            sayilar: { ...data.counts, sablonKatalogu: (stageApi?.templateCount || 0) + (data.counts?.templateSources || 0) },
            projeler: (data.projects?.items || []).slice(0, 6).map(p => ({ ad: p.title, tur: p.kind, yayinda: p.published })),
            prlar: (data.work?.prs || []).slice(0, 6).map(pr => ({ no: pr.number, baslik: pr.title, durum: pr.status })),
            baglantilar: (data.connectors || []).map(c => ({ ad: c.name, bagli: c.connected }))
          };
        }
        if (item.name === "sahne_goster") {
          const view = String(args?.gorunum || "ozet");
          stageApi?.openStage(view, { focusId: args?.odak_id || "", action: args?.komut || "", topic: args?.baslik || "" });
          return { state: "acildi", gorunum: view, komut: args?.komut || "" };
        }
        if (item.name === "bildirim_islem") {
          const id = String(args?.bildirim_id || stageApi?.activeNotice?.id || "");
          const act = String(args?.islem || "dismissed");
          if (id) await stageApi?.dismissNotice({ id }, act);
          return { state: "tamamlandi", bildirim_id: id, islem: act };
        }
        if (item.name === "uzamsal_pencere_ac") {
          const winId = String(args?.pencere || "").trim();
          const focus = !!args?.odakla;
          if (!["mail", "stage", "factory", "design", "skills", "mcp", "code", "preview"].includes(winId)) {
            return { error: "Geçerli bir 3B pencere adı belirt (mail, stage, factory, design, skills, mcp, code, preview)." };
          }
          if (window.GitmappDotBridge) {
            await window.GitmappDotBridge.runActions([{ type: "open_spatial_window", window: winId, focus, label: winId + " 3B penceresi açılıyor" }]);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: winId, focus } }));
          }
          return { state: "acildi", pencere: winId, odakla: focus };
        }
        if (item.name === "sla_tara") {
          const res = await request("POST", "/ops-scan", {});
          if (res?.summary) setNotice(res.summary);
          if ((res?.alerts || []).length > 0) {
            window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: "stage", focus: false } }));
          }
          return {
            ozet: res?.summary || "SLA taraması tamamlandı.",
            uyariSayisi: (res?.alerts || []).length,
            yeniBildirim: res?.emittedCount || 0,
            sayilar: res?.counts || {}
          };
        }
        return { error: "Bu işlem bu oturumda kullanılamıyor." };
      }
      async function onVoiceEvent(connection, message) {
        if (voice.current !== connection) return;
        let event;
        try { event = JSON.parse(message.data); } catch { return; }
        if (event.type === "error") {
          connection.responding = false;
          if (event.error?.code !== "conversation_already_has_active_response") setError("Dot ses isteğini tamamlayamadı. Tekrar konuşmayı dene.");
        }
        if (event.type === "input_audio_buffer.speech_started") {
          connection.listening = true;
          inputTimes.current.set(event.item_id, Date.now());
          setStatus("listening");
        }
        if (event.type === "input_audio_buffer.speech_stopped") {
          connection.listening = false;
          setStatus("ready");
        }
        if (event.type === "output_audio_buffer.started") {
          connection.playing = true;
          setStatus("speaking");
        }
        if (["output_audio_buffer.stopped", "output_audio_buffer.cleared"].includes(event.type)) {
          connection.playing = false;
          if (!connection.listening) setStatus("ready");
          if (event.type === "output_audio_buffer.stopped") flushAnnouncement(connection);
        }
        if (event.type === "response.created") connection.responding = true;
        if (event.type === "conversation.item.input_audio_transcription.completed" && event.item_id) {
          const at = inputTimes.current.get(event.item_id) || Date.now();
          inputTimes.current.delete(event.item_id);
          if (event.transcript?.trim()) void saveMessage({ id: event.item_id, role: "user", channel: "voice", text: event.transcript.trim().slice(0, 4000), at, final: true });
        }
        if (event.type === "conversation.item.input_audio_transcription.failed") inputTimes.current.delete(event.item_id);
        if (event.type === "response.output_audio_transcript.delta" && event.item_id) {
          const previous = latestMessages.current.find(m => m.id === event.item_id);
          mergeMessages([{ id: event.item_id, role: "assistant", channel: "voice", text: ((previous?.text || "") + (event.delta || "")).slice(0, 4000), at: previous?.at || Date.now() }]);
        }
        if (event.type === "response.output_audio_transcript.done" && event.item_id && event.transcript?.trim()) {
          const previous = latestMessages.current.find(m => m.id === event.item_id);
          void saveMessage({ id: event.item_id, role: "assistant", channel: "voice", text: event.transcript.trim().slice(0, 4000), at: previous?.at || Date.now(), final: true });
        }
        if (event.type !== "response.done") return;
        connection.responding = false;
        if (event.response?.status === "completed") {
          const tools = (event.response.output || []).filter(item => item.type === "function_call" && item.call_id && !connection.calls.has(item.call_id));
          if (tools.length) {
            connection.pendingTools++;
            try {
              for (const item of tools) {
                if (voice.current !== connection || connection.calls.has(item.call_id)) continue;
                connection.calls.add(item.call_id);
                let result;
                try { result = await callTool(item); } catch (error) { result = { error: error.message }; }
                send(connection, { type: "conversation.item.create",
                  item: { type: "function_call_output", call_id: item.call_id, output: JSON.stringify(result) } });
              }
            } finally { connection.pendingTools--; }
            if (voice.current === connection) respond(connection);
          }
        }
        if (voice.current === connection) {
          if (connection.pendingResponse && !connection.responding && !connection.listening) respond(connection);
          else flushAnnouncement(connection);
        }
      }

      async function startVoice() {
        if (voice.current || !voiceAvailable) return;
        const connection = { abort: new AbortController(), calls: new Set(), responding: false, pendingResponse: false, listening: false, pendingTools: 0 };
        voice.current = connection;
        inputTimes.current.clear();
        setError("");
        setStatus("connecting");
        try {
          connection.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
          if (voice.current !== connection) return closeVoice(connection);
          const peer = connection.peer = new RTCPeerConnection();
          const output = audio.current;
          peer.ontrack = event => {
            if (voice.current !== connection || !output) return;
            output.srcObject = event.streams[0] || new MediaStream([event.track]);
            output.play().catch(() => { if (voice.current === connection) setUnlockAudio(true); });
          };
          for (const track of connection.stream.getAudioTracks()) {
            track.enabled = false;
            peer.addTrack(track, connection.stream);
          }
          const channel = connection.channel = peer.createDataChannel("oai-events");
          channel.onmessage = event => { void onVoiceEvent(connection, event); };
          channel.onopen = () => {
            if (voice.current !== connection) return;
            clearTimeout(connection.timeout);
            for (const { role, text } of latestMessages.current.filter(message => message.final).slice(-12)) {
              send(connection, { type: "conversation.item.create", item: {
                type: "message", role, content: [{ type: role === "assistant" ? "output_text" : "input_text", text }]
              } });
            }
            connection.stream.getAudioTracks().forEach(track => { track.enabled = true; });
            setStatus("ready");
            setVoiceFailed(false);
            onEvent?.("connected");
          };
          channel.onclose = () => {
            if (voice.current === connection) stopVoice("Ses bağlantısı kapandı. Yeniden bağlanabilirsin.");
          };
          peer.onconnectionstatechange = () => {
            if (peer.connectionState === "failed" && voice.current === connection) stopVoice("Ses bağlantısı koptu. Tekrar dene.");
          };
          connection.timeout = setTimeout(() => {
            if (voice.current === connection) stopVoice("Ses bağlantısı zamanında açılamadı. Tekrar dene.");
          }, 18000);
          const offer = await peer.createOffer();
          await peer.setLocalDescription(offer);
          const desc = studioBridge.describe ? studioBridge.describe() : null;
          const result = await request("POST", "/voice", {
            ...context,
            orchestrate: true,
            policy: policyRef.current,
            screen: desc?.view || "ana",
            sdp: peer.localDescription?.sdp || offer.sdp,
            zone: Intl.DateTimeFormat().resolvedOptions().timeZone
          }, connection.abort.signal);
          if (voice.current === connection) await peer.setRemoteDescription({ type: "answer", sdp: result.sdp });
        } catch (error) {
          if (voice.current !== connection) return;
          const message = ["NotAllowedError", "PermissionDeniedError"].includes(error.name)
            ? "Tarayıcıdan mikrofon izni verip tekrar dene."
            : error.name === "NotFoundError" ? "Mikrofon bulunamadı. Mikrofon bağla veya yaz."
            : error.status ? error.message : "Ses bağlantısı açılamadı. Tekrar dene veya yaz.";
          onEvent?.("voice_error");
          stopVoice(message);
        }
      }
      const toggleMute = () => {
        const next = !muted;
        voice.current?.stream?.getAudioTracks().forEach(track => { track.enabled = !next; });
        setMuted(next);
      };
      async function action(kind, fn) {
        if (working.current) return;
        working.current = true;
        setPending(kind);
        setError("");
        setNotice("");
        try { await fn(); }
        catch (error) { if (!lifetime.current?.signal.aborted) setError(error.message); }
        finally {
          working.current = false;
          if (!lifetime.current?.signal.aborted) setPending(null);
        }
      }
      const sendTextContent = async rawText => {
        const text = String(rawText || "").trim();
        if (!text) return;
        followLog.current = true;
        setSelectedGoal(null);
        await action("chat", async () => {
          const entry = { id: crypto.randomUUID(), text, at: Date.now(), role: "user", channel: "text", final: true };
          const connection = voice.current;
          let sentToVoice = false;
          if (connection?.channel?.readyState === "open") {
            await request("POST", "/messages", { ...entry, ...context });
            mergeMessages([entry]);
            sentToVoice = voice.current === connection && send(connection, { type: "conversation.item.create", item: {
              type: "message", role: "user", content: [{ type: "input_text", text }]
            } });
            if (sentToVoice) respond(connection);
          }
          if (!sentToVoice) {
            const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const desc = studioBridge.describe ? studioBridge.describe() : null;
            const screen = desc?.view || (location.hash || "#ana").replace(/^#/, "").split(/[/?]/)[0] || "ana";
            const curStudio = studioRef.current;
            const studioState = curStudio ? studioBridge.live?.(curStudio.id) || null : null;
            const { proposal: suggested, uiActions, failoverNote, blueprint, suggestions: replySuggestions, stage: stageDirective, ...reply } = await request("POST", "/chat", {
              ...entry, ...context, zone, policy, screen, liveScreen: desc, studioState,
              pendingProposal: !!proposalRef.current, lastError: desc?.lastError || error || "",
              stageContext: stageApi?.stageContextRef?.current || undefined,
              activeNotice: stageApi?.activeNotice || undefined
            });
            mergeMessages([entry, { ...reply, uiActions, failoverNote, blueprint, suggestions: replySuggestions, final: true }]);
            if (failoverNote) setNotice(failoverNote);
            if (stageDirective?.view) {
              stageApi?.openStage(stageDirective.view, { topic: stageDirective.topic || stageDirective.title || "" });
            }
            const actions = Array.isArray(uiActions) ? uiActions : [];
            const pendingBefore = proposalRef.current;
            let handledStart = false;
            if (actions.some(a => a.type === "approve_proposal") && pendingBefore && pendingBefore.kind !== "mail_draft") {
              approveCurrent(pendingBefore);
            }
            if (actions.some(a => a.type === "studio_retry") && curStudio && retryAllowed(studioState?.lastRun) && !studioState?.busy) {
              void retryStudio("Dot kararıyla");
            }
            const screenActions = actions.filter(a => !["approve_proposal", "studio_retry"].includes(a.type));
            if (screenActions.length && window.GitmappDotBridge) {
              window.GitmappDotBridge.runActions(screenActions, null, {
                startNewProject: act => { handledStart = true; return runStudioTaskNow(act.prompt, act.kind || "app", true); },
                studioControl: act => studioBridge.configure?.(act.action),
                approvePending: () => executePendingProposal(),
                runOpsScan: async () => {
                  const res = await request("POST", "/ops-scan", {});
                  if (res?.summary) setNotice(res.summary);
                  return res;
                }
              });
            }
            if (suggested && !(handledStart && suggested.kind === "new_project") && !actions.some(a => a.type === "approve_proposal")) {
              setProposal({ ...suggested, id: entry.id });
            }
          }
          setDraft(current => current.trim() === text ? "" : current);
        });
      };
      const sendText = event => {
        event.preventDefault();
        return sendTextContent(draft);
      };
      const approveStudio = (pendingItem = proposalRef.current) => {
        if (!pendingItem) return;
        setCountdown(0);
        const target = pendingItem;
        recovery.current.attempts = 0;
        const text = target.text.trim();
        if (sentStudioProposals.current.has(target.id)) return;
        sentStudioProposals.current.add(target.id);
        const isNew = target.kind === "new_project" || !studioBridge.current();
        const kind = target.targetKind || "app";
        const template = target.template || "";
        setProposal(null);
        if (draft.trim() === text) setDraft("");
        runStudioTaskNow(text, kind, isNew, template);
      };
      const retryAllowed = run => run?.status === "error" && run.canRetry !== false && ![401, 402, 403].includes(run.code) &&
        !/kredi|bakiye|anahtar|yetki|giriş yap|oturum/i.test(run.error || "");
      const retryStudio = async reason => {
        const curStudio = studioRef.current;
        if (!curStudio || studioBridge.current()?.id !== curStudio.id || !studioBridge.retry) return false;
        recovery.current.attempts++;
        const note = reason + " son iş yeniden deneniyor (" + recovery.current.attempts + "/2).";
        setNotice(note);
        announce(note);
        const result = await studioBridge.retry(curStudio.id).catch(() => null);
        return result?.ok !== false && !!result;
      };
      approveRef.current = approveStudio;
      studioRunHandler.current = ({ session, run }) => {
        const curStudio = studioRef.current;
        if (!curStudio || !run || session !== curStudio.id) return;
        const say = text => {
          void saveMessage({ id: crypto.randomUUID(), role: "assistant", channel: "text", text, at: Date.now(), final: true });
          announce(text);
        };
        if (run.status === "error") {
          const canRetry = retryAllowed(run);
          // Dot Koruyucu açıksa yeniden denemeyi o yürütür; panel aynı işi ikinci kez başlatmaz.
          const guarded = !!window.GitmappDotGuardian?.enabled();
          const auto = !guarded && canRetry && policyRef.current === "auto" && recovery.current.attempts < 2;
          const reason = "Stüdyo'daki son iş hata verdi" + (run.code ? " (" + run.code + ")" : "") + ": " + (run.error || "neden bildirilmedi") + ".";
          say(reason + (guarded && canRetry && policyRef.current === "auto" ? " Dot Koruyucu devrede: kendim yeniden deniyorum, gerekirse modeli değiştiriyorum."
            : auto ? " Kendim yeniden deniyorum."
            : !canRetry ? " Bu hata yeniden denemeyle çözülmez; ilgili ayarı (kredi, anahtar veya yetki) kontrol etmen gerekiyor."
            : recovery.current.attempts >= 2 ? " İki deneme de olmadı. İsteği küçültmeyi ya da başka bir model seçmeyi öneririm."
            : " İstersen 'yeniden dene' yaz, hemen başlatayım."));
          if (auto) {
            clearTimeout(recovery.current.timer);
            recovery.current.timer = setTimeout(() => { void retryStudio("Hata algılandı,"); }, 1500);
          }
        } else if (run.status === "ok" && recovery.current.attempts > 0) {
          recovery.current.attempts = 0;
          setNotice("Yeniden deneme başarılı.");
          say("Yeniden deneme başarılı, Stüdyo işi tamamladı. Sonucu önizlemede görebilirsin.");
        } else if (run.status === "ok" && run.kind === "agent") {
          say("Yapılacaklar listesi hazır. Stüdyo'da listeyi kontrol edip “Geliştirmeyi başlat” dediğinde üretim başlar.");
        }
      };
      const approveCurrent = pendingItem => {
        if (!pendingItem) return;
        if (pendingItem.kind === "reminder") approveReminder(pendingItem);
        else if (pendingItem.kind === "note") approveNote();
        else if (pendingItem.kind === "mail_draft") setNotice("E-posta gönderimi için 'Onayla ve Gönder' düğmesine dokun.");
        else if (!project || pendingItem.kind === "new_project") approveStudio(pendingItem);
        else approveWork(pendingItem);
      };
      const approveWork = (pendingItem = proposalRef.current) => action("work", async () => {
        const target = pendingItem;
        if (!target) return;
        const result = await request("POST", "/work", { ...target, project });
        setWork(result);
        if (draft.trim() === target.text) setDraft("");
        setProposal(null);
        setNotice(result.queued ? "Ek istek, mevcut işin ardından aynı dala alınacak." : "İstek Kod Ajanı’na gönderildi.");
      });
      const approve = () => (!project || proposal?.kind === "new_project") ? approveStudio(proposal) : approveWork(proposal);
      const approveReminder = (pendingItem = proposalRef.current) => action("reminder", async () => {
        if (!pendingItem) return;
        const { id, title, at } = pendingItem;
        await request("POST", "/reminders", { ...context, id, title, at });
        setProposal(null);
        setRemindersOpen(true);
        await load();
        setNotice("Hatırlatma kaydedildi.");
      });
      const approveMailDraft = () => action("mail-send", async () => {
        let draftId = proposal.id;
        if (!draftId || !String(draftId).startsWith("mdrf_")) {
          const created = await request("POST", "/mail/drafts", { to: proposal.to, subject: proposal.subject, body: proposal.body });
          draftId = created.draft.id;
        } else {
          await request("PATCH", "/mail/drafts/" + encodeURIComponent(draftId), { to: proposal.to, subject: proposal.subject, body: proposal.body });
        }
        await request("POST", "/mail/drafts/" + encodeURIComponent(draftId) + "/send", {});
        setProposal(null);
        stageApi?.openStage("mail", { action: "yenile" });
        setNotice("E-posta onaylı olarak gönderildi.");
        announce("E-posta gönderildi.");
      });
      const approveNote = () => action("note", async () => {
        await request("POST", "/notes", { title: proposal.title, body: proposal.body });
        setProposal(null);
        stageApi?.openStage("notlar", { action: "yenile" });
        setNotice("Not kaydedildi.");
      });
      const resetConversation = () => action("reset", async () => {
        await request("DELETE", "/messages" + query(project, studio?.id));
        latestMessages.current = [];
        setMessages([]);
        setProposal(null);
        setCountdown(0);
        setLiveCheck(null);
        setSelectedGoal(null);
        setNotice("Yeni sohbet başlatıldı.");
      });
      const launchBlueprint = bp => {
        if (!bp) return;
        setProposal(null);
        setCountdown(0);
        const res = runStudioTaskNow(bp.prompt, bp.kind || "app", true, bp.templateId || "");
        if (res && !res.error && window.innerWidth <= 680) close();
      };
      const editBlueprint = bp => {
        if (!bp) return;
        setProposal(null);
        setCountdown(0);
        useSuggestion(bp.prompt || "");
      };
      const launchTemplate = tpl => {
        if (!tpl) return;
        setTemplatesOpen(false);
        setMenu(null);
        setProposal(null);
        setCountdown(0);
        if (typeof studioBridge.startNew === "function") {
          const res = studioBridge.startNew({ prompt: tpl.desc || tpl.name, kind: tpl.kind || "app", template: tpl.id });
          if (res?.error) { setError(res.error); return; }
          setNotice(res?.message || `“${tpl.name}” şablonu Stüdyo’da açıldı.`);
          if (window.innerWidth <= 680) close();
        }
      };
      const subscribe = () => action("push", async () => {
        if (!pushAvailable) throw new Error(device.ios ? "iPhone’da Gitmapp’i ana ekrana ekleyip oradan aç." : "Bu tarayıcı telefon bildirimlerini desteklemiyor.");
        if (pushSetup?.error) {
          setPushSetup(null);
          throw new Error(pushSetup.error);
        }
        if (!pushSetup) return;
        const { key, registration, subscription: current } = pushSetup;
        const currentKey = current && new Uint8Array(current.options.applicationServerKey || []);
        if (current && !key.every((part, index) => part === currentKey[index])) {
          await current.unsubscribe();
          setPushSetup({ ...pushSetup, subscribed: false, subscription: null });
          setNotice("Cihaz kaydı yenilendi. Bildirimleri açmak için tekrar dokun.");
          return;
        }
        let subscription;
        try {
          subscription = current || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        } catch (error) {
          throw new Error(error.name === "NotAllowedError" ? "Telefon bildirimleri için tarayıcıdan izin ver." : "Telefon bildirimi açılamadı. Tekrar dene.");
        }
        await request("POST", "/push", subscription.toJSON());
        setPushSetup({ ...pushSetup, subscription, subscribed: true });
        setNotice("Telefon bildirimleri bu cihazda açık.");
      });
      const unsubscribe = () => action("push", async () => {
        const subscription = pushSetup?.subscription;
        if (!subscription) return;
        await request("DELETE", "/push?endpoint=" + encodeURIComponent(subscription.endpoint));
        await subscription.unsubscribe();
        setPushSetup({ ...pushSetup, subscription: null, subscribed: false });
        setNotice("Dot bildirimleri bu cihazda kapalı.");
      });
      const saveReminder = event => {
        event.preventDefault();
        action("reminder", async () => {
          const at = new Date(when);
          if (!Number.isFinite(at.getTime())) throw new Error("Hatırlatma tarihini ve saatini seç.");
          await request("POST", "/reminders", { ...context, id: crypto.randomUUID(), title, at: at.toISOString().replace(/\.\d{3}Z$/, "Z") });
          setManual(false);
          setTitle("");
          setWhen("");
          await load();
          setNotice("Hatırlatma kaydedildi.");
        });
      };
      const removeReminder = item => action("reminder", async () => {
        await request("DELETE", "/reminders/" + encodeURIComponent(item.id) + query(item.project));
        await load();
      });
      useEffect(() => {
        const ctl = new AbortController();
        const screen = (location.hash || "#studio").replace(/^#/, "").split(/[/?]/)[0] || "studio";
        request("GET", "/context" + query(project, studio?.id) + "&policy=" + encodeURIComponent(policy) + "&screen=" + encodeURIComponent(screen), undefined, ctl.signal)
          .then(res => { if (!ctl.signal.aborted && res?.context) setSysCtx(res.context); })
          .catch(() => {});
        return () => ctl.abort();
      }, [project, studio?.id, policy]);
      const runLiveVerify = () => action("verify", async () => {
        const lastUrl = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
        const target = lastUrl || prompt("Doğrulanacak canlı adresi gir (ör. https://uygulamam.com):", "https://");
        if (!target || !target.trim()) return;
        const res = await request("POST", "/verify-live", { url: target.trim() });
        setLiveCheck(res);
        setNotice(res.ok ? res.summary : (res.error || res.summary || "Canlı adres doğrulanamadı."));
      });

      const projectOptions = projects || [];
      const activeProject = projectOptions.find(item => item.id === project) || null;
      const activeCtxLabel = activeProject
        ? (activeProject.title || activeProject.repo || "Proje")
        : studio ? (studio.title || "Açık çalışma") : "Yeni proje";
      const activeCtxBadge = activeProject
        ? (activeProject.branch || "main")
        : "Stüdyo";
      const browserVoice = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
      const showBrowserVoice = browserVoice && status === "closed" && snapshot && (voiceFailed || !snapshot.voice || !voiceAvailable);
      const current = snapshot?.work;
      const projectName = studio?.title || activeProject?.title || "Proje";
      const phaseLabel = muted
        ? "Mikrofon sessizde"
        : pending === "chat"
          ? "Düşünüyor…"
          : {
              closed: "Hazır",
              connecting: "Bağlanıyor…",
              ready: "Ses aktif · Konuşabilirsin",
              listening: "Seni dinliyor…",
              speaking: "Dot yanıtlıyor…"
            }[status] || "Hazır";
      const conn = sysCtx?.capabilities?.connectors;
      const lastLive = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
      const stageIdx = lastLive ? 5 : liveScreen?.hasDocument ? 3 : liveScreen?.busy ? 2 : liveScreen?.studioOpen ? 2 : 1;
      const steps = [[1, "Fikir", "Ana sayfaya dön ve fikrini anlat"], [2, "Üretim", "Yazdığını Stüdyo’da üret"], [3, "Önizle", "Canlı önizlemeyi aç"], [4, "Kontrol", "Uygulamayı kontrol et"], [5, "Yayın", "Yayına hazırla"]];
      const runStageAction = stage => {
        if (stage === 1) {
          if ((location.hash || "#ana").startsWith("#ana")) composer.current?.focus();
          else location.hash = "#ana";
        } else if (stage === 2) {
          if (draft.trim().length >= 8) runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
          else location.hash = "#studio";
        } else if (stage === 3) {
          if (!studioRef.current && !liveScreen?.hasDocument) setNotice("Önce bir fikir yaz veya şablon başlat; önizleme Stüdyo’da açılır.");
          studioBridge.configure?.("onizleme_ac");
        } else if (stage === 4) {
          if (!studioRef.current && !liveScreen?.hasDocument) setNotice("Kontrol için önce Stüdyo’da bir taslak oluştur.");
          studioBridge.configure?.("kontrol_et");
        } else if (stage === 5) {
          studioBridge.configure?.("yayin_hazirla");
        }
      };
      const codeTaskLabel = project ? "Kod görevi olarak ver" : studio ? "Stüdyo’ya görev olarak ver" : "Yeni proje olarak başlat";
      const giveCodeTask = () => {
        setMenu(null);
        if (policy === "auto" && !project) runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
        else setProposal({ id: crypto.randomUUID(), kind: !project && !studioBridge.current() ? "new_project" : "work", targetKind: "app", text: draft.trim() });
      };
      const fitComposer = el => { if (!el) return; el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 148) + "px"; };
      const useSuggestion = text => { setDraft(text); requestAnimationFrame(() => { fitComposer(composer.current); composer.current?.focus(); }); };
      const menuItem = (icon, label, onClick, extra = {}) => html`<button type="button" role="menuitem" class="gm-dot-mi" disabled=${extra.disabled}
        onClick=${() => { setMenu(null); onClick(); }}><${Icon} n=${icon} s=${16}/><span>${label}</span>${extra.hint && html`<small>${extra.hint}</small>`}</button>`;
      const suggestions = [
        "Maillerimi özetle",
        project ? "Açık projeyi geliştirelim" : "Emlakçı mobil uygulaması",
        "Yarın 10:00’da bana hatırlat"
      ];
      const allTemplates = Array.isArray(templates) ? templates : [];
      const goalTemplates = selectedGoal
        ? allTemplates.filter(t => (t.kind || "app") === selectedGoal).slice(0, 3)
        : [];
      const filteredTemplates = allTemplates.filter(t => {
        if (tplKind !== "all" && (t.kind || "app") !== tplKind) return false;
        const q = tplQuery.trim().toLowerCase();
        if (!q) return true;
        return [t.name, t.sector, t.desc, ...(t.feat || [])].filter(Boolean).join(" ").toLowerCase().includes(q);
      });
      const lastMsg = messages.at(-1);
      const hideRedundantProposal = proposal?.kind === "new_project" && !studio && !project && !!lastMsg?.blueprint;

      const selectContextOption = nextProjectId => {
        setMenu(null);
        setProject(nextProjectId);
        requestAnimationFrame(() => ctxBtnRef.current?.focus());
      };
      const onContextTriggerKeyDown = event => {
        if (["ArrowDown", "Enter", " "].includes(event.key) && menu !== "context") {
          event.preventDefault();
          setMenu("context");
        }
      };
      const onContextListKeyDown = event => {
        const items = [...(ctxListRef.current?.querySelectorAll('[role="option"], .gm-dot-ctx-tpl') || [])];
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (event.key === "ArrowDown") {
          event.preventDefault();
          items[(idx + 1) % items.length]?.focus();
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          items[(idx - 1 + items.length) % items.length]?.focus();
        } else if (event.key === "Home") {
          event.preventDefault();
          items[0]?.focus();
        } else if (event.key === "End") {
          event.preventDefault();
          items.at(-1)?.focus();
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setMenu(null);
          ctxBtnRef.current?.focus();
        }
      };

      return html`<div class="gm-dot-backdrop" aria-hidden="true" onClick=${close}></div>
      <aside role="dialog" aria-modal="false" aria-label="Dot çalışma asistanı" class=${"gm-dot" + (docked ? " is-docked" : "")} ref=${panel} tabindex="-1"
        data-voice=${status}
        onKeyDown=${event => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (menu) { const wasCtx = menu === "context"; setMenu(null); if (wasCtx) ctxBtnRef.current?.focus(); return; }
          if (templatesOpen) { setTemplatesOpen(false); return; }
          if (remindersOpen) { setRemindersOpen(false); return; }
          close();
        }}>
        <span class="gm-dot-grabber" aria-hidden="true"></span>
        <header class="gm-dot-head">
          <span class=${"gm-dot-mark" + (ready ? " is-live" : pending === "chat" ? " is-thinking" : "")} aria-hidden="true">
            <${ready ? DotVoiceBars : DotMark} size=${18}/>
          </span>
          <div class="gm-dot-heading">
            <div class="gm-dot-title-row"><h2>Dot</h2></div>
            <p role="status" class=${ready ? "is-live" : pending === "chat" ? "is-thinking" : ""}>${phaseLabel}</p>
          </div>
          <button type="button" class="gm-dot-policy" data-policy=${policy} onClick=${togglePolicy}
            aria-label=${policy === "auto" ? "Çalışma kipi: Auto. Onaylı kipe geç" : "Çalışma kipi: Onaylı. Auto kipe geç"}
            title=${policy === "auto" ? "Auto: güvenli proje, tasarım ve gezinme adımlarını hemen başlatır; yayın ve hesap işlemleri her zaman onaylıdır" : "Onaylı: her görevden önce onay ister (sesle “Onay verdim” diyebilirsin)"}>
            <span aria-hidden="true"></span>${policy === "auto" ? "Auto" : "Onaylı"}
          </button>
<button type="button" class="gm-dot-policy" data-policy=${guard ? "auto" : "off"} aria-pressed=${guard} onClick=${() => { const next = !guard; window.GitmappDotGuardian?.setEnabled(next); setGuard(next); setNotice(next ? "Dot Koruyucu açık: hata olunca kendim yeniden denerim, gerekirse modeli değiştiririm." : "Dot Koruyucu kapalı: hatalarda yalnız bilgi veririm."); }}
            aria-label=${guard ? "Dot Koruyucu açık. Kapat" : "Dot Koruyucu kapalı. Aç"}
            title="Dot Koruyucu: panel kapalıyken de Stüdyo hatalarını izler, kendisi yeniden dener ve gerekirse modeli değiştirir. Kredi, anahtar, yayın ve ödeme işleri her zaman onayınla.">
            <span aria-hidden="true"></span>Koruyucu
          </button>
                    <div class="gm-dot-menu-wrap">
            <button type="button" class="gm-dot-ib" aria-label="Diğer seçenekler" aria-haspopup="menu" aria-expanded=${menu === "more"} onClick=${() => setMenu(menu === "more" ? null : "more")}><${Icon} n="more" s=${18}/></button>
            ${menu === "more" && html`<div class="gm-dot-menu is-top" role="menu" aria-label="Dot seçenekleri">
              ${menuItem("plus", "Yeni sohbet", resetConversation, { disabled: !!pending || (!messages.length && !proposal && !notice) })}
              ${menuItem("sparkles", "Şablon galerisi", () => setTemplatesOpen(true), { hint: allTemplates.length ? String(allTemplates.length) : "" })}
              ${menuItem("layers", "Sahne ve sunum", () => stageApi?.openStage("ozet"))}
              ${menuItem("globe", "Canlı siteyi kontrol et", runLiveVerify, { disabled: !!pending })}
              <div class="gm-dot-mi-dock">${menuItem("panelR", docked ? "Yüzen pencereye dön" : "Sağa sabitle", toggleDocked)}</div>
              ${sysCtx && html`<div class="gm-dot-menu-ctx" role="none">
                <small>Bağlam</small>
                <p>${[liveScreen?.viewTitle || "Stüdyo", sysCtx.capabilities.skillsCatalogCount ? sysCtx.capabilities.skillsCatalogCount + "+ beceri" : "", conn?.github ? "GitHub bağlı" : "", conn?.hostinger ? "Hostinger bağlı" : ""].filter(Boolean).join(" · ")}</p>
                ${lastLive && html`<a href=${lastLive} target="_blank" rel="noopener noreferrer" role="menuitem">Canlı siteyi aç ↗</a>`}
              </div>`}
            </div>`}
          </div>
          <button type="button" class="gm-dot-ib" onClick=${close} aria-label="Dot’u kapat"><${Icon} n="x" s=${18}/></button>
        </header>
        <div class="gm-dot-context">
          <div class="gm-dot-ctx-wrap">
            <button type="button" ref=${ctxBtnRef} role="combobox" aria-label="Kod projesi" aria-haspopup="listbox"
              aria-expanded=${menu === "context"} aria-controls="gm-dot-ctx-list" class="gm-dot-ctx-btn"
              disabled=${!!pending}
              onClick=${() => setMenu(menu === "context" ? null : "context")}
              onKeyDown=${onContextTriggerKeyDown}>
              <span class="gm-dot-ctx-ico" aria-hidden="true"><${Icon} n=${activeProject ? "branch" : "sparkles"} s=${15}/></span>
              <span class="gm-dot-ctx-title">${activeCtxLabel}</span>
              <span class="gm-dot-ctx-badge">${activeCtxBadge}</span>
              <span class="gm-dot-ctx-chev" aria-hidden="true"><${Icon} n="chevDown" s=${14}/></span>
            </button>
            ${menu === "context" && html`<div id="gm-dot-ctx-list" ref=${ctxListRef} class="gm-dot-ctx-pop" role="listbox"
              aria-label="Proje ve çalışma alanı seçimi" onKeyDown=${onContextListKeyDown}>
              <div class="gm-dot-ctx-grp" role="presentation">Stüdyo</div>
              <button type="button" role="option" aria-selected=${!project} class="gm-dot-ctx-opt"
                onClick=${() => selectContextOption("")}>
                <span class="gm-dot-ctx-opt-ico" aria-hidden="true"><${Icon} n="sparkles" s=${15}/></span>
                <span class="gm-dot-ctx-opt-body">
                  <span class="gm-dot-ctx-opt-top"><b>${studio ? studio.title : "Yeni proje"}</b><span class="gm-dot-ctx-opt-tag">Stüdyo</span></span>
                  <span class="gm-dot-ctx-opt-sub">${studio ? (studio.hasDocument ? "Açık Stüdyo oturumu" : "Taslak Stüdyo oturumu") : "Sıfırdan uygulama, site veya oyun"}</span>
                </span>
                ${!project && html`<span class="gm-dot-ctx-opt-chk" aria-hidden="true"><${Icon} n="check" s=${15}/></span>`}
              </button>
              <button type="button" class="gm-dot-ctx-tpl" onClick=${() => { setMenu(null); setTemplatesOpen(true); }}>
                <${Icon} n="plus" s=${14}/><span>Şablonla yeni proje başlat</span>
              </button>
              ${projectOptions.length > 0 && html`<hr class="gm-dot-ctx-sep"/>
                <div class="gm-dot-ctx-grp" role="presentation">Bağlı Depolar</div>
                ${projectOptions.map(item => {
                  const duplicate = projectOptions.some(other => other.id !== item.id && other.title === item.title && other.repo === item.repo && other.branch === item.branch);
                  const subText = [item.repo, duplicate ? "#" + item.id.slice(-6) : ""].filter(Boolean).join(" · ") || "Bağlı depo";
                  return html`<button type="button" key=${item.id} role="option" aria-selected=${project === item.id} class="gm-dot-ctx-opt"
                    onClick=${() => selectContextOption(item.id)}>
                    <span class="gm-dot-ctx-opt-ico" aria-hidden="true"><${Icon} n="folder" s=${15}/></span>
                    <span class="gm-dot-ctx-opt-body">
                      <span class="gm-dot-ctx-opt-top"><b>${item.title || item.repo || "Proje"}</b>${item.branch && html`<span class="gm-dot-ctx-opt-tag">${item.branch}</span>`}</span>
                      <span class="gm-dot-ctx-opt-sub">${subText}</span>
                    </span>
                    ${project === item.id && html`<span class="gm-dot-ctx-opt-chk" aria-hidden="true"><${Icon} n="check" s=${15}/></span>`}
                  </button>`;
                })}`}
            </div>`}
          </div>
          <nav class="gm-dot-stages" aria-label="Uçtan uca proje aşamaları">
            ${steps.map(([n, l, hint]) => html`<button type="button" key=${n}
              class=${"gm-dot-step" + (stageIdx === n ? " on" : stageIdx > n ? " done" : "")}
              aria-current=${stageIdx === n ? "step" : undefined}
              aria-label=${n + ". " + l + (stageIdx > n ? " · tamamlandı" : stageIdx === n ? " · şu an" : "")} title=${hint}
              onClick=${() => runStageAction(n)}><i aria-hidden="true"></i><span>${l}</span></button>`)}
          </nav>
        </div>
        <audio ref=${audio} autoplay playsinline></audio>
        <div class="gm-dot-body">
          ${(error || hostError) && html`<p class="gm-dot-alert" role="alert"><${Icon} n="alert" s=${15}/><span>${error || hostError}</span></p>`}
          ${notice && html`<div class="gm-dot-toast" role="status"><span>${notice}</span><button type="button" class="gm-dot-ib is-sm" aria-label="Bildirimi kapat" onClick=${() => setNotice("")}><${Icon} n="x" s=${14}/></button></div>`}
          ${(unlockAudio || showBrowserVoice || snapshot && (!snapshot.voice || !voiceAvailable)) && html`<div class="gm-dot-note">
            ${snapshot && (!snapshot.voice || !voiceAvailable) && html`<span>${!voiceAvailable ? "Bu cihazda mikrofon kullanılamıyor; yazarak devam edebilirsin." : "Sesli görüşme şu an kapalı; yazılı sohbet açık."}</span>`}
            ${unlockAudio && html`<button type="button" class="gm-dot-b" onClick=${() => audio.current.play().then(() => setUnlockAudio(false)).catch(() => setError("Tarayıcı ses oynatmaya izin vermedi."))}>Sesi dinle</button>`}
            ${showBrowserVoice && html`<button type="button" class="gm-dot-b" onClick=${openCall}>Tarayıcı sesine geç</button>`}
          </div>`}
          <div class="gm-dot-log" ref=${log} role="log" aria-label="Dot sohbeti" tabindex="0" onScroll=${event => {
            const el = event.currentTarget;
            followLog.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
          }}>
            ${!messages.length && html`<div class="gm-dot-empty">
              <div class="gm-dot-empty-head">
                <span class="gm-dot-empty-mark" aria-hidden="true"><${DotMark} size=${22}/></span>
                <div>
                  <h3>Ne üzerinde çalışalım?</h3>
                  <p class="gm-dot-empty-sub">Fikrini anlat ya da hedef seç; planını kurup Stüdyo’da hemen başlatalım.</p>
                </div>
              </div>
              <div class="gm-dot-goals" role="group" aria-label="Üretim hedefleri">
                ${GOAL_CARDS.map(g => html`<button type="button" key=${g.kind}
                  class=${"gm-dot-goal" + (selectedGoal === g.kind ? " is-on" : "")}
                  aria-pressed=${selectedGoal === g.kind}
                  onClick=${() => setSelectedGoal(selectedGoal === g.kind ? null : g.kind)}>
                  <span class="gm-dot-goal-ic" aria-hidden="true"><${DotGoalIcon} kind=${g.kind} size=${16}/></span>
                  <b>${g.title}</b>
                  <small>${g.sub}</small>
                </button>`)}
              </div>
              ${selectedGoal && (() => {
                const goal = GOAL_CARDS.find(g => g.kind === selectedGoal);
                return html`<div class="gm-dot-goal-panel" role="region" aria-label=${goal.title + " başlangıç seçenekleri"}>
                  <div class="gm-dot-goal-panel-hd">
                    <b>${goal.title} · Hızlı başlangıç</b>
                    <button type="button" class="gm-dot-goal-all" onClick=${() => { setTplKind(selectedGoal); setTemplatesOpen(true); }}>Tüm şablonlar →</button>
                  </div>
                  ${goalTemplates.length > 0 && html`<div class="gm-dot-goal-tpls">
                    ${goalTemplates.map(t => html`<button type="button" key=${t.id} class="gm-dot-goal-tpl" onClick=${() => launchTemplate(t)}>
                      <i class="gm-dot-tpl-swatch" style=${{ background: t.pr || "var(--d-acc)" }} aria-hidden="true"></i>
                      <span><b>${t.name}</b><small>${t.sector || t.desc}</small></span>
                      <em>Başlat</em>
                    </button>`)}
                  </div>`}
                  <button type="button" class="gm-dot-b is-pri" onClick=${() => useSuggestion(goal.starter)}>
                    <${Icon} n="sparkles" s=${14}/> Örnek ${goal.title.toLowerCase()} fikri yaz
                  </button>
                </div>`;
              })()}
              <div class="gm-dot-suggest">
                <button type="button" class="gm-dot-chip is-tpl" onClick=${() => setTemplatesOpen(true)}>
                  <${Icon} n="layers" s=${14}/> Şablonla başla
                </button>
                ${suggestions.map(text => html`<button type="button" key=${text} class="gm-dot-chip" onClick=${() => useSuggestion(text)}>${text}</button>`)}
              </div>
            </div>`}
            ${messages.map((item, idx) => {
              const isLast = idx === messages.length - 1;
              const bp = item.blueprint;
              const qSuggestions = isLast && item.role === "assistant" && !pending && Array.isArray(item.suggestions) ? item.suggestions : [];
              return html`<div key=${item.id} class=${"gm-dot-msg " + item.role} aria-live=${item.final ? undefined : "off"}>
                <b class="gm-dot-sr">${item.role === "user" ? "Sen" : "Dot"}</b>
                ${item.role === "user" ? html`<p>${item.text}</p>` : html`<${DotMessageBody} text=${item.text}/>`}
                ${bp && html`<section class="gm-dot-blueprint" aria-label=${"Başlangıç planı · " + bp.title}>
                  <div class="gm-dot-bp-top">
                    <h4>${bp.title}</h4>
                    <div class="gm-dot-bp-badges">
                      <span class="gm-dot-bp-badge">${PLATFORM_LABELS[bp.platform] || "Web"}</span>
                      <span class="gm-dot-bp-badge">${KIND_LABELS[bp.kind] || "Uygulama"}</span>
                    </div>
                  </div>
                  ${bp.summary && html`<p class="gm-dot-bp-sum">${bp.summary}</p>`}
                  ${bp.modules?.length > 0 && html`<div class="gm-dot-bp-mods">${bp.modules.map(m => html`<span key=${m} class="gm-dot-bp-mod">${m}</span>`)}</div>`}
                  <div class="gm-dot-bp-acts">
                    <button type="button" class="gm-dot-b is-pri" disabled=${!!pending} onClick=${() => launchBlueprint(bp)}>Stüdyo’da Oluştur</button>
                    <button type="button" class="gm-dot-b" disabled=${!!pending} onClick=${() => editBlueprint(bp)}>Düzenle</button>
                  </div>
                </section>`}
                ${(item.uiActions?.length > 0 || item.failoverNote) && html`<div class="gm-dot-msg-meta">
                  ${(item.uiActions || []).map((a, aIdx) => html`<span key=${aIdx} class="gm-dot-pill"><${Icon} n="compass" s=${12}/>${a.label}</span>`)}
                  ${item.failoverNote && html`<span class="gm-dot-pill">Yedek modelle devam edildi</span>`}
                </div>`}
                ${qSuggestions.length > 0 && html`<div class="gm-dot-quick-replies" role="group" aria-label="Hızlı devam seçenekleri">
                  ${qSuggestions.map(s => html`<button type="button" key=${s} class="gm-dot-qchip" onClick=${() => sendTextContent(s)}>${s}</button>`)}
                </div>`}
              </div>`;
            })}
            ${pending === "chat" && html`<div class="gm-dot-thinking" role="status" aria-live="polite">
              <span class="gm-dot-thinking-dot" aria-hidden="true"></span>
              <span>Dot düşünüyor…</span>
            </div>`}
          </div>
          ${liveCheck && html`<section class=${"gm-dot-work" + (liveCheck.ok ? " is-ok" : " is-warn")} aria-label="Canlı site doğrulaması">
            <header><b>${liveCheck.ok ? "Canlı site doğrulandı" : "Canlı sitede uyarı var"}</b><button type="button" class="gm-dot-ib is-sm" aria-label="Doğrulamayı kapat" onClick=${() => setLiveCheck(null)}><${Icon} n="x" s=${14}/></button></header>
            <p>${liveCheck.summary || liveCheck.error}</p>
            ${liveCheck.url && html`<a href=${liveCheck.url} target="_blank" rel="noopener noreferrer">${liveCheck.url}</a>`}
          </section>`}
          ${current?.status && html`<section class=${"gm-dot-work" + (current.error ? " is-warn" : "")} aria-label="Kod işi">
            <header><span class="gm-dot-state" data-state=${current.status}></span><b>${labels[current.status]}</b>${active(current.status) && html`<button type="button" class="gm-dot-b" disabled=${pending || current.cancelRequested} onClick=${() => action("stop", async () => setWork(await request("POST", "/work/stop", { project, run: current.runId })))}><${Icon} n="stop" s=${13}/> Durdur</button>`}</header>
            <p>${current.title}</p>${current.step && html`<small>${current.step}</small>`}
            ${current.error && html`<div class="gm-dot-work-err" role="alert">Neden: ${current.error}</div>`}
            ${current.pr && html`<a href=${current.pr.url} target="_blank" rel="noopener noreferrer">PR #${current.pr.number} · Değişiklikleri incele</a>`}
            ${current.files.length > 0 && html`<details><summary>Değişen dosyalar (${current.files.length})</summary><ul>${current.files.map(file => html`<li key=${typeof file === "string" ? file : file.path}>${typeof file === "string" ? file : file.path}</li>`)}</ul></details>`}
            ${current.questions?.length > 0 && html`<${Questions} key=${current.runId} qs=${current.questions} busy=${!!pending || current.cancelRequested}
              onSend=${answers => action("answer", async () => setWork(await request("POST", "/work/answer", { project, run: current.runId, answers })))}/>`}
            ${current.queued && html`<div class="gm-dot-queue"><small>${current.queued.error || "Sıradaki istek"} · ${current.queued.text}</small>
              <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => action("queue", async () => {
                await request("DELETE", "/work/queue/" + current.queued.id + query(project));
                await load();
              })}>Kaldır</button></div>`}
          </section>`}
          ${proposal?.kind === "reminder" && html`<section class="gm-dot-work is-ask" aria-label="Hatırlatma önerisi">
            <b>${proposal.title}</b>
            <time datetime=${proposal.at}>${date.format(Date.parse(proposal.at))}</time>
            <div class="gm-dot-actions"><button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${() => approveReminder()}>Hatırlatmayı kaydet</button>
              <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
          </section>`}
          ${proposal?.kind === "mail_draft" && html`<section class="gm-dot-work is-ask" aria-label="E-posta gönderim onayı">
            <b>E-posta taslağı · onay bekliyor</b>
            <input class="gm-dot-field" aria-label="Onaylanacak alıcı" value=${proposal.to || ""} onInput=${e => setProposal({ ...proposal, to: e.target.value })}/>
            <input class="gm-dot-field" aria-label="Onaylanacak konu" value=${proposal.subject || ""} onInput=${e => setProposal({ ...proposal, subject: e.target.value })}/>
            <textarea class="gm-dot-field" aria-label="Onaylanacak e-posta metni" rows="3" value=${proposal.body || ""} onInput=${e => setProposal({ ...proposal, body: e.target.value })}></textarea>
            <div class="gm-dot-actions">
              <button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${approveMailDraft}>Onayla ve Gönder</button>
              <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
            </div>
          </section>`}
          ${proposal?.kind === "note" && html`<section class="gm-dot-work is-ask" aria-label="Not önerisi">
            <b>Not · ${proposal.title}</b>
            <p>${proposal.body}</p>
            <div class="gm-dot-actions">
              <button type="button" class="gm-dot-b is-pri" disabled=${pending} onClick=${approveNote}>Notlara kaydet</button>
              <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
            </div>
          </section>`}
          ${proposal && !["reminder", "mail_draft", "note"].includes(proposal.kind) && !hideRedundantProposal && html`<section class="gm-dot-work is-ask" aria-label="Görev isteğini onayla">
            <b>${proposal.kind === "new_project" ? "Yeni Stüdyo projesi" : `${projectName} · ${!project ? "Stüdyo isteği" : active(current?.status) ? "İşe ek istek" : "Kod isteği"}`}</b>
            <textarea class="gm-dot-field" aria-label=${project ? "Onaylanacak kod isteği" : "Onaylanacak görev isteği"} rows="2" maxlength="4000" value=${proposal.text}
              onInput=${event => setProposal({ ...proposal, text: event.target.value, edited: true })}></textarea>
            ${countdown > 0 && html`<small role="status">Auto: ${countdown} sn içinde Stüdyo’ya gönderilecek. Düzenlersen ya da Vazgeç dersen beklerim.</small>`}
            <div class="gm-dot-actions"><button type="button" class="gm-dot-b is-pri" disabled=${pending || proposal.text.trim().length < 8}
              onClick=${approve}>${proposal.kind === "new_project" || !studio && !project ? "Yeni projeyi başlat" : !project ? "Onayla ve Stüdyo’ya gönder" : active(current?.status) ? "Onayla ve sıraya al" : "Onayla ve gönder"}</button>
              <button type="button" class="gm-dot-b" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
          </section>`}
        </div>
        <footer class="gm-dot-realtime-footer">
          <form class="gm-dot-composer" onSubmit=${sendText}>
            <textarea ref=${composer} rows="1" aria-label="Dot’a mesaj" placeholder="Fikrini anlat ya da görev ver…" maxlength="4000" value=${draft}
              onInput=${event => { setDraft(event.target.value); fitComposer(event.target); }}
              onKeyDown=${event => {
                if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
                  event.preventDefault();
                  if (draft.trim()) event.currentTarget.form.requestSubmit();
                }
              }}></textarea>
            <div class="gm-dot-composer-bar">
              <div class="gm-dot-menu-wrap">
                <button type="button" class="gm-dot-ib" aria-label="Araçlar" aria-haspopup="menu" aria-expanded=${menu === "tools"} onClick=${() => setMenu(menu === "tools" ? null : "tools")}><${Icon} n="plus" s=${18}/></button>
                ${menu === "tools" && html`<div class="gm-dot-menu is-up" role="menu" aria-label="Dot araçları">
                  ${menuItem("sparkles", "Şablonlar", () => setTemplatesOpen(true), { hint: allTemplates.length ? String(allTemplates.length) : "" })}
                  ${menuItem("code", codeTaskLabel, giveCodeTask, { disabled: !!pending || draft.trim().length < 8, hint: draft.trim().length < 8 ? "Önce yaz" : "" })}
                  <hr/>
                  ${menuItem("mail", "Mail", () => stageApi?.openStage("mail"))}
                  ${menuItem("edit", "Notlar", () => stageApi?.openStage("notlar"))}
                  ${menuItem("layers", "Sunum", () => stageApi?.openStage("sunum"))}
                  ${menuItem("bell", "Hatırlatmalar", () => setRemindersOpen(true), { hint: snapshot?.reminders?.length ? String(snapshot.reminders.length) : "" })}
                </div>`}
              </div>
              <span class="gm-dot-hint" aria-hidden="true">Enter gönderir · Shift+Enter yeni satır</span>
              <span class="gm-dot-spacer" aria-hidden="true"></span>
              ${ready && html`<button type="button" class="gm-dot-ib" aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} onClick=${toggleMute}><${Icon} n=${muted ? "volumeX" : "volume"} s=${17}/></button>`}
              ${status === "closed"
                ? html`<button type="button" class="gm-dot-ib gm-dot-voice-btn" disabled=${!snapshot?.voice || !voiceAvailable} onClick=${startVoice} aria-label="Sesli görüşmeyi başlat" title="Sesli konuş"><${Icon} n="mic" s=${18}/></button>`
                : html`<button type="button" class="gm-dot-ib gm-dot-voice-btn is-live" onClick=${() => stopVoice()} aria-label="Sesli görüşmeyi kapat" title="Sesi kapat"><${Icon} n="mic" s=${18}/></button>`}
              <button type="submit" class="gm-dot-send" aria-label="Gönder" title="Gönder" disabled=${pending || status === "connecting" || !draft.trim()}><${Icon} n="arrowUp" s=${18}/></button>
            </div>
          </form>
        </footer>
        ${(remindersOpen || templatesOpen) && html`<div class="gm-dot-scrim" aria-hidden="true" onClick=${() => { setRemindersOpen(false); setTemplatesOpen(false); }}></div>`}
        ${templatesOpen && html`<section class="gm-dot-sheet" aria-label="Şablonlar">
          <header><b>Şablon Galerisi</b><span class="gm-dot-pill">${filteredTemplates.length} şablon</span><button type="button" class="gm-dot-ib is-sm" aria-label="Şablonları kapat" onClick=${() => setTemplatesOpen(false)}><${Icon} n="x" s=${16}/></button></header>
          <div class="gm-dot-tpl-search">
            <${Icon} n="search" s=${15}/>
            <input type="search" aria-label="Şablon ara" placeholder="Sektör veya şablon ara…" value=${tplQuery} onInput=${e => setTplQuery(e.target.value)}/>
            ${tplQuery && html`<button type="button" class="gm-dot-ib is-sm" aria-label="Aramayı temizle" onClick=${() => setTplQuery("")}><${Icon} n="x" s=${14}/></button>`}
          </div>
          <div class="gm-dot-tpl-tabs" role="tablist" aria-label="Şablon türleri">
            ${[["all", "Tümü"], ["app", "Uygulama"], ["site", "Web Sitesi"], ["game", "Oyun"]].map(([k, lbl]) => html`<button type="button" key=${k}
              role="tab" aria-selected=${tplKind === k} class="gm-dot-tpl-tab" onClick=${() => setTplKind(k)}>${lbl}</button>`)}
          </div>
          ${filteredTemplates.length ? html`<div class="gm-dot-tpl-list">${filteredTemplates.slice(0, 24).map(t => html`<article key=${t.id} class="gm-dot-tpl-card">
            <div class="gm-dot-tpl-top">
              <i class="gm-dot-tpl-swatch" style=${{ background: t.pr || "var(--d-acc)" }} aria-hidden="true"></i>
              <div class="gm-dot-tpl-meta">
                <b>${t.name}</b>
                <small>${[t.sector, KIND_LABELS[t.kind] || "Uygulama"].filter(Boolean).join(" · ")}</small>
              </div>
              <button type="button" class="gm-dot-b is-pri" onClick=${() => launchTemplate(t)}>Başlat</button>
            </div>
            ${t.desc && html`<p class="gm-dot-tpl-desc">${t.desc}</p>`}
            ${Array.isArray(t.feat) && t.feat.length > 0 && html`<div class="gm-dot-tpl-feats">${t.feat.slice(0, 3).map(f => html`<span key=${f}>${f}</span>`)}</div>`}
          </article>`)}</div>` : html`<p class="gm-dot-muted">Aramaya uyan şablon bulunamadı.</p>`}
        </section>`}
        ${remindersOpen && html`<section class="gm-dot-sheet" aria-label="Hatırlatmalar">
          <header><b>Hatırlatmalar</b><button type="button" class="gm-dot-ib is-sm" aria-label="Hatırlatmaları kapat" onClick=${() => setRemindersOpen(false)}><${Icon} n="x" s=${16}/></button></header>
          <div class="gm-dot-actions">
            <button type="button" class=${"gm-dot-b" + (manual ? " is-on" : "")} onClick=${() => setManual(!manual)} aria-expanded=${manual}><${Icon} n="plus" s=${14}/> Hatırlatma ekle</button>
            <button type="button" class="gm-dot-b" disabled=${pending || pushAvailable && !pushSetup} onClick=${pushSetup?.subscribed ? unsubscribe : subscribe}>
              <${Icon} n="bell" s=${14}/> ${pushSetup?.subscribed ? "Telefon bildirimlerini kapat" : pushAvailable && !pushSetup ? "Bildirim hazırlanıyor…" : "Telefon bildirimlerini aç"}
            </button>
          </div>
          ${manual && html`<form class="gm-dot-reminder" onSubmit=${saveReminder}>
            <input class="gm-dot-field" aria-label="Hatırlatma metni" placeholder="Ne hatırlatayım?" minlength="2" maxlength="240" required value=${title} onInput=${event => setTitle(event.target.value)}/>
            <input class="gm-dot-field" type="datetime-local" aria-label="Hatırlatma tarihi ve saati" required value=${when} onInput=${event => setWhen(event.target.value)}/>
            <button class="gm-dot-b is-pri" disabled=${pending}>Kaydet</button>
          </form>`}
          ${snapshot?.reminders.length ? html`<ul class="gm-dot-reminders">${snapshot.reminders.map(item => html`<li key=${item.id} id=${"dot-reminder-" + item.id} tabindex="-1" class=${item.state === "due" ? "is-due" : ""}>
            <${Icon} n=${item.state === "due" ? "bell" : "clock"} s=${15}/>
            <div><b>${item.title}</b><small>${date.format(item.due)}${item.projectTitle ? " · " + item.projectTitle : ""}${item.state === "due" ? " · Zamanı geldi" : ""}</small></div>
            <button type="button" class="gm-dot-ib is-sm" disabled=${pending} aria-label=${"Hatırlatmayı kaldır · " + item.title} onClick=${() => removeReminder(item)}><${Icon} n="trash" s=${15}/></button>
          </li>`)}</ul>` : html`<p class="gm-dot-muted">Henüz hatırlatma yok.</p>`}
        </section>`}
      </aside>`;
    }
    return { DotHost, DotButton };
  };
})();
