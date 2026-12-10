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
  const fmtTime = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });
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

    function DotButton({ project, compact = false }) {
      return html`<button type="button" class=${compact ? "composer-mic gm-dot-launch" : "btn ghost gm-dot-launch"}
        aria-label="Dot ile konuş" title="Dot ile konuş" onClick=${e => openDot(project, e.currentTarget)}>
        <${Icon} n="headphones" s=${16}/> ${!compact && "Dot ile konuş"}
      </button>`;
    }

    function DotHost({ user, studio, openCall }) {
      const [open, setOpen] = useState(false);
      const [docked, setDocked] = useState(() => { try { return localStorage.getItem("gmDotDocked") === "1"; } catch { return false; } });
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

      const toggleDocked = () => setDocked(prev => {
        const next = !prev;
        try { localStorage.setItem("gmDotDocked", next ? "1" : "0"); } catch {}
        return next;
      });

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
        ${DotStage && html`<${DotStage}
          open=${stage.open}
          initialView=${stage.view}
          focusId=${stage.focusId}
          command=${stage.command}
          voiceStatus=${voiceStatus}
          dotDocked=${open && docked}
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
          docked=${docked} toggleDocked=${toggleDocked} stageOpen=${stage.open}
          stageApi=${stageApi} openCall=${() => { dismiss(); openCall(); }}/>`}
      `;
    }

    function DotPanel({ project, projects, setProject, reminder, clearReminder, close, hostError, studio, liveScreen, studioBridge, openCall, stageApi, docked, toggleDocked, stageOpen }) {
      const [snapshot, setSnapshot] = useState(null), [messages, setMessages] = useState([]);
      const [status, setStatus] = useState("closed"), [muted, setMuted] = useState(false);
      const [draft, setDraft] = useState(""), [pending, setPending] = useState(null);
      const [proposal, setProposal] = useState(null), [remindersOpen, setRemindersOpen] = useState(!!reminder);
      const [manual, setManual] = useState(false), [title, setTitle] = useState(""), [when, setWhen] = useState("");
      const [notice, setNotice] = useState(""), [error, setError] = useState(""), [unlockAudio, setUnlockAudio] = useState(false);
      const [pushSetup, setPushSetup] = useState(null);
      const [voiceFailed, setVoiceFailed] = useState(false);
      const [policy, setPolicy] = useState(() => { try { return localStorage.getItem("gmDotPolicy") || "auto"; } catch { return "auto"; } });
      const [flowOpen, setFlowOpen] = useState(() => { try { return localStorage.getItem("gmDotFlow") !== "0"; } catch { return true; } });
      const [copiedId, setCopiedId] = useState("");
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
      const voice = useRef(null), audio = useRef(null), log = useRef(null), panel = useRef(null), composerRef = useRef(null);
      const lifetime = useRef(null), work = useRef(null), working = useRef(false), latestMessages = useRef([]);
      const inputTimes = useRef(new Map());
      const followLog = useRef(true), stateRequest = useRef(0), reminderTarget = useRef(reminder);
      const sentStudioProposals = useRef(new Set());
      // v6.103.0 — Gözle → Teşhis → Onar → Doğrula + canlı ekran senkronu ref'leri
      const proposalRef = useRef(null), policyRef = useRef(policy), recovery = useRef({ attempts: 0, timer: null });
      const [countdown, setCountdown] = useState(0);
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
      const togglePolicy = () => setPolicy(prev => { const next = prev === "auto" ? "approved" : "auto"; try { localStorage.setItem("gmDotPolicy", next); } catch {} return next; });
      const toggleFlow = () => setFlowOpen(prev => { const next = !prev; try { localStorage.setItem("gmDotFlow", next ? "1" : "0"); } catch {} return next; });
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
      }, [messages]);
      // Gözle: Stüdyo her işin sonucunu bildirir; Dot hatayı sorulmadan gerçek mesajıyla söyler ve uygunsa kendisi yeniden dener.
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
      // Auto kipte Stüdyo önerisi 5 sn sonra kendiliğinden gönderilir; düzenleme veya Vazgeç bunu durdurur.
      const approveRef = useRef(null);
      useEffect(() => {
        const pending = proposalRef.current;
        if (!studio || !pending || pending.kind === "reminder" || pending.edited || policy !== "auto") { setCountdown(0); return; }
        let left = 5;
        setCountdown(left);
        const timer = setInterval(() => {
          left--;
          if (left > 0) { setCountdown(left); return; }
          clearInterval(timer);
          setCountdown(0);
          if (proposalRef.current?.id === pending.id && !proposalRef.current.edited) approveRef.current?.(proposalRef.current);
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
        if (clean.length < 4) { setError("Görevi biraz daha net yaz."); return { error: "Görev çok kısa." }; }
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
          const pending = proposalRef.current;
          if (!pending) return { error: "Ekranda bekleyen bir öneri yok." };
          if (pending.kind === "mail_draft") return { state: "insan_onayi_gerekli", message: "E-posta gönderimi için ekrandaki 'Onayla ve Gönder' düğmesine dokunmalısın." };
          approveCurrent(pending);
          return { state: "onaylandi", kind: pending.kind || "work" };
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
      const submitText = async rawText => {
        const text = String(rawText || "").trim();
        if (!text) return;
        followLog.current = true;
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
            const { proposal: suggested, uiActions, failoverNote, stage: stageDirective, ...reply } = await request("POST", "/chat", {
              ...entry, ...context, zone, policy, screen, liveScreen: desc, studioState,
              pendingProposal: !!proposalRef.current, lastError: desc?.lastError || error || "",
              stageContext: stageApi?.stageContextRef?.current || undefined,
              activeNotice: stageApi?.activeNotice || undefined
            });
            mergeMessages([entry, { ...reply, uiActions, failoverNote, final: true }]);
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
          if (composerRef.current) composerRef.current.style.height = "auto";
        });
      };
      const sendText = async event => {
        event.preventDefault();
        await submitText(draft);
      };
      const copyMessage = async item => {
        try {
          await navigator.clipboard.writeText(item.text || "");
          setCopiedId(item.id);
          setTimeout(() => setCopiedId(cur => cur === item.id ? "" : cur), 1600);
        } catch {
          setNotice("Mesaj panoya kopyalanamadı.");
        }
      };
      const approveStudio = (pending = proposalRef.current) => {
        if (!pending) return;
        setCountdown(0);
        const target = pending;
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
      // Kredi, anahtar ve yetki hataları yeniden denemeyle çözülmez; Dot bunları kendisi tekrar etmez.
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
          const auto = canRetry && policyRef.current === "auto" && recovery.current.attempts < 2;
          const reason = "Stüdyo'daki son iş hata verdi" + (run.code ? " (" + run.code + ")" : "") + ": " + (run.error || "neden bildirilmedi") + ".";
          say(reason + (auto ? " Kendim yeniden deniyorum."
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
      const approveCurrent = pending => {
        if (!pending) return;
        if (pending.kind === "reminder") approveReminder(pending);
        else if (pending.kind === "note") approveNote();
        else if (pending.kind === "mail_draft") setNotice("E-posta gönderimi için 'Onayla ve Gönder' düğmesine dokun.");
        else if (!project || pending.kind === "new_project") approveStudio(pending);
        else approveWork(pending);
      };
      const approveWork = (pending = proposalRef.current) => action("work", async () => {
        const target = pending;
        if (!target) return;
        const result = await request("POST", "/work", { ...target, project });
        setWork(result);
        if (draft.trim() === target.text) setDraft("");
        setProposal(null);
        setNotice(result.queued ? "Ek istek, mevcut işin ardından aynı dala alınacak." : "İstek Kod Ajanı’na gönderildi.");
      });
      const approve = () => (!project || proposal?.kind === "new_project") ? approveStudio(proposal) : approveWork(proposal);
      const approveReminder = (pending = proposalRef.current) => action("reminder", async () => {
        if (!pending) return;
        const { id, title, at } = pending;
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
          // Browsers such as Safari require subscribe() to run in the button's gesture.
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
      const projectLabels = projectOptions.map(item => projectOptions.some(other => other.id !== item.id && other.title === item.title)
        ? [item.title, item.repo, item.branch].filter(Boolean).join(" · ") : item.title);
      const browserVoice = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
      const showBrowserVoice = browserVoice && status === "closed" && snapshot && (voiceFailed || !snapshot.voice || !voiceAvailable);
      const current = snapshot?.work;
      const projectName = studio?.title || projects?.find(item => item.id === project)?.title || "Proje";
      const phase = { closed: "Hazır", connecting: "Ses bağlanıyor…", ready: "Canlı ses açık", listening: "Seni dinliyor…", speaking: "Dot yanıtlıyor…" };
      const conn = sysCtx?.capabilities?.connectors;
      const lastLive = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
      const stageIdx = lastLive ? 5 : liveScreen?.hasDocument ? 3 : liveScreen?.busy ? 2 : liveScreen?.studioOpen ? 2 : 1;
      const flowSteps = [
        { n: 1, label: "Fikir", hint: "Ana sayfaya dön veya yeni bir fikir başlat", available: true },
        { n: 2, label: "Üretim", hint: draft.trim().length >= 8 ? "Yazdığın istekle Stüdyo üretimini başlat" : "Stüdyo çalışma alanını aç", available: true },
        { n: 3, label: "Önizle", hint: liveScreen?.hasDocument ? "Canlı önizlemeyi aç" : "Önizleme için önce bir proje çıktısı üret", available: !!liveScreen?.hasDocument },
        { n: 4, label: "Kontrol", hint: liveScreen?.hasDocument ? "Çıktıyı otomatik kontrol et" : lastLive ? "Canlı yayındaki adresi doğrula" : "Kontrol için Stüdyo çıktısı veya canlı adres gerekir", available: !!(liveScreen?.hasDocument || lastLive) },
        { n: 5, label: "Yayın", hint: liveScreen?.hasDocument || liveScreen?.studioOpen ? "Canlıya Al çekmecesini aç" : "Yayın ayarlarına geç", available: true }
      ];
      const activeStep = flowSteps.find(s => s.n === stageIdx) || flowSteps[0];
      const reminderCount = snapshot?.reminders?.length || 0;
      const runStageAction = stage => {
        setError("");
        if (stage === 1) {
          location.hash = "#ana";
          setNotice("Fikir ve başlangıç ekranına geçildi.");
        } else if (stage === 2) {
          if (draft.trim().length >= 8) {
            runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
          } else {
            location.hash = "#studio";
            setNotice("Stüdyo açık — ne üretmek istediğini aşağıya yazabilir veya konuşabilirsin.");
            composerRef.current?.focus();
          }
        } else if (stage === 3) {
          if (liveScreen?.hasDocument) {
            studioBridge.configure?.("onizleme_ac");
            setNotice("Canlı önizleme açıldı.");
          } else {
            setNotice("Önizleme için önce Stüdyo’da bir ekran üretmen gerekiyor.");
            composerRef.current?.focus();
          }
        } else if (stage === 4) {
          if (liveScreen?.hasDocument) {
            studioBridge.configure?.("kontrol_et");
            setNotice("Stüdyo kontrolü başlatıldı.");
          } else if (lastLive) {
            runLiveVerify();
          } else {
            setNotice("Kontrol için açık bir Stüdyo çıktısı veya canlı adres gerekiyor.");
          }
        } else if (stage === 5) {
          if (liveScreen?.hasDocument || liveScreen?.studioOpen) {
            studioBridge.configure?.("yayin_hazirla");
            setNotice("Canlıya Al çekmecesi açıldı; son yayın onayı sende.");
          } else {
            location.hash = "#yayin";
            setNotice("Yayın ayarlarına geçildi.");
          }
        }
      };
      const hasTrayCards = !!(liveCheck || current?.status || proposal || remindersOpen);
      const handleComposerInput = event => {
        const el = event.target;
        setDraft(el.value);
        el.style.height = "auto";
        el.style.height = Math.min(el.scrollHeight, 108) + "px";
      };
      const handleComposerKeyDown = event => {
        if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          if (!pending && status !== "connecting" && draft.trim()) submitText(draft);
        }
      };
      const triggerTaskProposal = () => {
        const text = draft.trim();
        if (text.length < 8) return;
        if (policy === "auto" && !project) runStudioTaskNow(text, "app", !studioBridge.current());
        else setProposal({ id: crypto.randomUUID(), kind: !project && !studioBridge.current() ? "new_project" : "work", targetKind: "app", text });
      };
      return html`<aside role="dialog" aria-modal="false" aria-label="Dot çalışma asistanı" class=${"gm-dot" + (docked ? " is-docked" : "")} ref=${panel} tabindex="-1"
        onKeyDown=${event => { if (event.key === "Escape") { event.stopPropagation(); close(); } }}>
        <header class="gm-dot-head">
          <span class=${"gm-dot-mark" + (ready ? " is-live" : "")} aria-hidden="true"><${Icon} n=${ready ? "mic" : "sparkles"} s=${17}/></span>
          <div class="gm-dot-heading">
            <div class="gm-dot-title-row">
              <h2>Dot</h2>
              <span class=${"gm-dot-status-badge" + (ready ? " is-live" : pending ? " is-busy" : "")} role="status">
                <i aria-hidden="true"></i>
                ${muted ? "Sessizde" : pending === "chat" ? "Yanıtlıyor…" : phase[status]}
              </span>
            </div>
          </div>
          <div class="gm-dot-head-acts">
            <button type="button" class=${"btn g s gm-dot-head-btn" + (stageOpen ? " is-on" : "")} aria-pressed=${!!stageOpen}
              onClick=${() => stageApi?.openStage("ozet")} title="Dot Sahnesi: Mail, Notlar, Envanter ve Sunum">
              <${Icon} n="layers" s=${14}/> Sahne
            </button>
            <button type="button" class="gm-dot-policy" data-policy=${policy} onClick=${togglePolicy}
              title=${policy === "auto" ? "Auto mod: güvenli yeni proje, tasarım ve gezinme adımlarını anında başlatır; yayın ve hesap işlemleri her zaman onaylıdır" : "Onaylı mod: her görevden önce onay ister (sesle 'Onay verdim' diyebilirsin)"}>
              <${Icon} n=${policy === "auto" ? "zap" : "check"} s=${12}/> ${policy === "auto" ? "Auto" : "Onaylı"}
            </button>
            <button type="button" class="btn g s gm-dot-icon-btn" onClick=${toggleDocked} aria-pressed=${!!docked}
              aria-label=${docked ? "Yüzen pencereye dön" : "Sağ panele sabitle"} title=${docked ? "Yüzen pencereye dön" : "Sağ panele sabitle"}>
              <${Icon} n="panelR" s=${15}/>
            </button>
            <button type="button" class="btn g s gm-dot-icon-btn" onClick=${close} aria-label="Dot’u kapat" title="Dot’u kapat">
              <${Icon} n="x" s=${15}/>
            </button>
          </div>
        </header>

        <div class="gm-dot-context">
          <div class="gm-dot-realtime-controls">
            <select class="in" aria-label="Aktif çalışma veya kod projesi" value=${project} disabled=${pending || !projects} onChange=${event => setProject(event.target.value)}>
              <option value="">${studio ? studio.title + " · Stüdyo" : (liveScreen?.viewTitle ? liveScreen.viewTitle + " · Yeni proje" : "Yeni proje · Stüdyo")}</option>${projectOptions.map((item, index) => html`<option key=${item.id} value=${item.id}>${projectLabels[index]}${projectLabels.indexOf(projectLabels[index]) !== projectLabels.lastIndexOf(projectLabels[index]) ? " · " + item.id.slice(-6) : ""}</option>`)}
            </select>
            ${status === "closed"
              ? html`<button type="button" class="btn g s gm-dot-voice-btn" disabled=${!snapshot?.voice || !voiceAvailable} onClick=${startVoice} aria-label="Sesli görüşmeyi başlat" title="Canlı sesli görüşmeyi başlat"><${Icon} n="mic" s=${14}/> Ses</button>`
              : html`<button type="button" class="btn g s gm-dot-voice-btn is-live" onClick=${() => stopVoice()} aria-label="Sesli görüşmeyi kapat"><${Icon} n="mic" s=${14}/> Kapat</button>`}
            ${ready && html`<button type="button" class="btn g s gm-dot-icon-btn" aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} onClick=${toggleMute}><${Icon} n=${muted ? "volumeX" : "volume"} s=${15}/></button>`}
          </div>

          <section class="gm-dot-flow" aria-label="Proje akışı ve sistem durumu">
            <div class="gm-dot-flow-bar">
              <button type="button" class="gm-dot-flow-toggle" aria-expanded=${flowOpen} onClick=${toggleFlow}
                title="Proje aşama çubuğunu göster veya gizle">
                <span class="gm-dot-flow-dot" aria-hidden="true"></span>
                <span>Aşama ${stageIdx}/5 · <b>${activeStep.label}</b></span>
                <${Icon} n="chevDown" s=${13} style=${{ transform: flowOpen ? "rotate(180deg)" : "none", transition: "transform .18s ease" }}/>
              </button>
              <div class="gm-dot-meta-chips" aria-label="Bağlı yetenekler">
                ${sysCtx && html`<span class="gm-dot-chip" title="Aktif beceri kataloğu">${sysCtx.capabilities.skillsCatalogCount}+ beceri</span>`}
                ${conn?.github && html`<span class="gm-dot-chip is-ok" title="GitHub bağlantısı aktif">GitHub</span>`}
                ${conn?.hostinger && html`<span class="gm-dot-chip is-ok" title="Hostinger yayın bağlantısı aktif">Hostinger</span>`}
                ${lastLive && html`<a class="gm-dot-chip is-link" href=${lastLive} target="_blank" rel="noopener noreferrer" title="Yayındaki siteyi yeni sekmede aç">Canlı ↗</a>`}
              </div>
            </div>
            ${flowOpen && html`<nav class="gm-dot-flow-rail" aria-label="Uçtan uca proje aşamaları">
              ${flowSteps.map(step => {
                const isDone = stageIdx > step.n;
                const isOn = stageIdx === step.n;
                return html`<button type="button" key=${step.n}
                  class=${"gm-dot-step" + (isOn ? " is-on" : isDone ? " is-done" : "") + (!step.available ? " is-muted" : "")}
                  aria-current=${isOn ? "step" : undefined}
                  title=${step.hint}
                  onClick=${() => runStageAction(step.n)}>
                  <span class="gm-dot-step-idx" aria-hidden="true">${isDone ? html`<${Icon} n="check" s=${10}/>` : step.n}</span>
                  <span class="gm-dot-step-lbl">${step.label}</span>
                </button>`;
              })}
            </nav>`}
          </section>
        </div>

        <audio ref=${audio} autoplay playsinline></audio>
        ${unlockAudio && html`<div class="gm-dot-banner"><button type="button" class="btn g s" onClick=${() => audio.current.play().then(() => setUnlockAudio(false)).catch(() => setError("Tarayıcı ses oynatmaya izin vermedi."))}>Sesi dinle</button></div>`}
        ${snapshot && (!snapshot.voice || !voiceAvailable) && html`<p class="gm-dot-realtime-note">${!voiceAvailable ? "Bu cihazda mikrofon kullanılamıyor. Yazılı sohbetle devam edebilirsin." : "Sesli görüşme için OpenAI Realtime anahtarı gerekir; yazılı sohbet aktif."}</p>`}
        ${(error || hostError) && html`<p class="gm-dot-alert" role="alert">${error || hostError}</p>`}
        ${showBrowserVoice && html`<div class="gm-dot-banner"><button type="button" class="btn g s" onClick=${openCall}>Tarayıcı sesine geç</button></div>`}
        ${notice && html`<div class="gm-dot-notice" role="status">
          <span>${notice}</span>
          <button type="button" class="gm-dot-notice-x" aria-label="Bilgi mesajını kapat" onClick=${() => setNotice("")}><${Icon} n="x" s=${13}/></button>
        </div>`}

        <div class="gm-dot-body">
          <div class="gm-dot-log" ref=${log} role="log" aria-label="Dot sohbeti" tabindex="0" onScroll=${event => {
            const el = event.currentTarget;
            followLog.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
          }}>
            ${!messages.length && !pending && html`<section class="gm-dot-welcome" aria-label="Dot hızlı başlangıç">
              <div class="gm-dot-welcome-head">
                <span class="gm-dot-welcome-orb" aria-hidden="true"><${Icon} n="sparkles" s=${18}/></span>
                <div>
                  <h3>Nasıl yardımcı olayım?</h3>
                  <p>Fikrini uygulamaya dönüştür, açık projeni geliştir, maillerini özetle veya sunum hazırla.</p>
                </div>
              </div>
              <div class="gm-dot-starters">
                <button type="button" class="gm-dot-starter" onClick=${() => {
                  setDraft("Yeni bir web uygulaması oluştur: ");
                  composerRef.current?.focus();
                }}>
                  <span class="gm-dot-starter-ic" aria-hidden="true"><${Icon} n="rocket" s=${15}/></span>
                  <div>
                    <strong>Yeni proje başlat</strong>
                    <small>Fikrini çalışan site veya uygulamaya çevir</small>
                  </div>
                </button>
                <button type="button" class="gm-dot-starter" onClick=${() => submitText("Acil maillerimi ve bugünün kısa özetini getir.")}>
                  <span class="gm-dot-starter-ic" aria-hidden="true"><${Icon} n="mail" s=${15}/></span>
                  <div>
                    <strong>Mail & günlük özet</strong>
                    <small>Acil ve önemli e-postaları anında tara</small>
                  </div>
                </button>
                <button type="button" class="gm-dot-starter" onClick=${() => stageApi?.openStage("ozet")}>
                  <span class="gm-dot-starter-ic" aria-hidden="true"><${Icon} n="layers" s=${15}/></span>
                  <div>
                    <strong>Sahne & envanter</strong>
                    <small>Projeler, notlar ve slayt sunumunu aç</small>
                  </div>
                </button>
                <button type="button" class="gm-dot-starter" onClick=${runLiveVerify}>
                  <span class="gm-dot-starter-ic" aria-hidden="true"><${Icon} n="globe" s=${15}/></span>
                  <div>
                    <strong>Canlı site kontrolü</strong>
                    <small>Yayındaki adresin HTTP ve SSL sağlığını test et</small>
                  </div>
                </button>
              </div>
            </section>`}

            ${messages.map(item => html`<article key=${item.id} class=${"gm-dot-msg " + item.role} aria-live=${item.final ? undefined : "off"}>
              <header class="gm-dot-msg-head">
                <div class="gm-dot-msg-who">
                  <b>${item.role === "user" ? "Sen" : "Dot"}</b>
                  ${item.channel === "voice" && html`<span class="gm-dot-msg-tag">Sesli</span>`}
                </div>
                <div class="gm-dot-msg-tools">
                  ${item.at && html`<time datetime=${new Date(item.at).toISOString()}>${fmtTime.format(item.at)}</time>`}
                  ${item.role !== "user" && item.text && html`<button type="button" class="gm-dot-msg-copy"
                    aria-label=${copiedId === item.id ? "Mesaj kopyalandı" : "Mesajı kopyala"}
                    title=${copiedId === item.id ? "Kopyalandı" : "Kopyala"}
                    onClick=${() => copyMessage(item)}>
                    <${Icon} n=${copiedId === item.id ? "check" : "copy"} s=${12}/>
                  </button>`}
                </div>
              </header>
              <p>${item.text}</p>
              ${item.uiActions?.length > 0 && html`<div class="gm-dot-msg-meta">${item.uiActions.map((a, idx) => html`<span key=${idx} class="gm-dot-pill"><${Icon} n="compass" s=${11}/> ${a.label}</span>`)}</div>`}
              ${item.failoverNote && html`<div class="gm-dot-msg-meta"><span class="gm-dot-pill"><${Icon} n="zap" s=${11}/> Yedek modelle devam edildi</span></div>`}
            </article>`)}

            ${pending === "chat" && html`<div class="gm-dot-msg assistant gm-dot-typing" role="status" aria-live="polite">
              <header class="gm-dot-msg-head"><div class="gm-dot-msg-who"><b>Dot</b></div></header>
              <div class="gm-dot-dots" aria-label="Dot yanıt hazırlıyor">
                <span></span><span></span><span></span>
                <small>Yanıt hazırlanıyor…</small>
              </div>
            </div>`}
          </div>

          ${hasTrayCards && html`<div class="gm-dot-tray">
            ${liveCheck && html`<section class="gm-dot-work" aria-label="Canlı site doğrulaması">
              <header><b>${liveCheck.ok ? "✓ Canlı Doğrulandı" : "! Canlı Kontrol Uyarısı"}</b><button type="button" class="btn g s" onClick=${() => setLiveCheck(null)}>Kapat</button></header>
              <p>${liveCheck.summary || liveCheck.error}</p>
              ${liveCheck.url && html`<a href=${liveCheck.url} target="_blank" rel="noopener noreferrer">${liveCheck.url}</a>`}
            </section>`}
            ${current?.status && html`<section class="gm-dot-work" aria-label="Kod işi">
              <header><b>${labels[current.status]}</b>${active(current.status) && html`<button type="button" class="btn g s" disabled=${pending || current.cancelRequested} onClick=${() => action("stop", async () => setWork(await request("POST", "/work/stop", { project, run: current.runId })))}>Durdur</button>`}</header>
              <p>${current.title}</p>${current.step && html`<small>${current.step}</small>`}
              ${current.error && html`<div class="gm-dot-work-err" role="alert">Neden: ${current.error}</div>`}
              ${current.pr && html`<a href=${current.pr.url} target="_blank" rel="noopener noreferrer">PR #${current.pr.number} · Değişiklikleri incele</a>`}
              ${current.files.length > 0 && html`<details><summary>Değişen dosyalar</summary><ul>${current.files.map(file => html`<li key=${typeof file === "string" ? file : file.path}>${typeof file === "string" ? file : file.path}</li>`)}</ul></details>`}
              ${current.questions?.length > 0 && html`<${Questions} key=${current.runId} qs=${current.questions} busy=${!!pending || current.cancelRequested}
                onSend=${answers => action("answer", async () => setWork(await request("POST", "/work/answer", { project, run: current.runId, answers })))}/>`}
              ${current.queued && html`<div class="gm-dot-queue"><small>${current.queued.error || "Sıradaki istek"} · ${current.queued.text}</small>
                <button type="button" class="btn g s" disabled=${pending} onClick=${() => action("queue", async () => {
                  await request("DELETE", "/work/queue/" + current.queued.id + query(project));
                  await load();
                })}>Kaldır</button></div>`}
            </section>`}
            ${proposal?.kind === "reminder" && html`<section class="gm-dot-work is-approval" aria-label="Hatırlatma önerisi">
              <b>${proposal.title}</b>
              <time datetime=${proposal.at}>${date.format(Date.parse(proposal.at))}</time>
              <div class="gm-dot-actions"><button type="button" class="btn s" disabled=${pending} onClick=${() => approveReminder()}>Hatırlatmayı kaydet</button>
                <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
            </section>`}
            ${proposal?.kind === "mail_draft" && html`<section class="gm-dot-work is-approval" aria-label="E-posta gönderim onayı">
              <b>E-posta Taslağı · Onay Bekliyor</b>
              <input class="in" aria-label="Onaylanacak alıcı" value=${proposal.to || ""} onInput=${e => setProposal({ ...proposal, to: e.target.value })}/>
              <input class="in" aria-label="Onaylanacak konu" value=${proposal.subject || ""} onInput=${e => setProposal({ ...proposal, subject: e.target.value })}/>
              <textarea class="in" aria-label="Onaylanacak e-posta metni" rows="3" value=${proposal.body || ""} onInput=${e => setProposal({ ...proposal, body: e.target.value })}></textarea>
              <div class="gm-dot-actions">
                <button type="button" class="btn s" disabled=${pending} onClick=${approveMailDraft}>Onayla ve Gönder</button>
                <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
              </div>
            </section>`}
            ${proposal?.kind === "note" && html`<section class="gm-dot-work is-approval" aria-label="Not önerisi">
              <b>Not · ${proposal.title}</b>
              <p>${proposal.body}</p>
              <div class="gm-dot-actions">
                <button type="button" class="btn s" disabled=${pending} onClick=${approveNote}>Notlara kaydet</button>
                <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button>
              </div>
            </section>`}
            ${proposal && !["reminder", "mail_draft", "note"].includes(proposal.kind) && html`<section class="gm-dot-work is-approval" aria-label="Görev isteğini onayla">
              <b>${proposal.kind === "new_project" ? "Yeni Stüdyo Projesi" : `${projectName} · ${!project ? "Stüdyo isteği" : active(current?.status) ? "İşe ek istek" : "Kod isteği"}`}</b>
              <textarea class="in" aria-label="Onaylanacak görev isteği" rows="2" maxlength="4000" value=${proposal.text}
                onInput=${event => setProposal({ ...proposal, text: event.target.value, edited: true })}></textarea>
              ${countdown > 0 && html`<small role="status">Auto kip: ${countdown} sn içinde Stüdyo’ya gönderilecek. Düzenlersen veya Vazgeç dersen beklerim.</small>`}
              <div class="gm-dot-actions"><button type="button" class="btn s" disabled=${pending || proposal.text.trim().length < 8}
                onClick=${approve}>${proposal.kind === "new_project" || !studio && !project ? "Yeni Projeyi Başlat" : !project ? "Onayla ve Stüdyo’ya gönder" : active(current?.status) ? "Onayla ve sıraya al" : "Onayla ve gönder"}</button>
                <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
            </section>`}
            ${remindersOpen && html`<section class="gm-dot-work" aria-label="Hatırlatmalar">
              <header><b>Hatırlatmalar (${reminderCount})</b><button type="button" class="btn g s" onClick=${() => setRemindersOpen(false)}>Kapat</button></header>
              <div class="gm-dot-actions"><button type="button" class="btn g s" onClick=${() => setManual(!manual)} aria-expanded=${manual}>Hatırlatma ekle</button>
                <button type="button" class="btn g s" disabled=${pending || pushAvailable && !pushSetup} onClick=${pushSetup?.subscribed ? unsubscribe : subscribe}>
                  ${pushSetup?.subscribed ? "Telefon bildirimlerini kapat" : pushAvailable && !pushSetup ? "Bildirim hazırlanıyor…" : "Telefon bildirimlerini aç"}
                </button></div>
              ${manual && html`<form class="gm-dot-reminder" onSubmit=${saveReminder}>
                <input class="in" aria-label="Hatırlatma metni" placeholder="Ne hatırlatayım?" minlength="2" maxlength="240" required value=${title} onInput=${event => setTitle(event.target.value)}/>
                <input class="in" type="datetime-local" aria-label="Hatırlatma tarihi ve saati" required value=${when} onInput=${event => setWhen(event.target.value)}/>
                <button class="btn s" disabled=${pending}>Kaydet</button>
              </form>`}
              ${snapshot?.reminders.length ? html`<ul class="gm-dot-reminders">${snapshot.reminders.map(item => html`<li key=${item.id} id=${"dot-reminder-" + item.id} tabindex="-1">
                <div><b>${item.title}</b><small>${date.format(item.due)}${item.projectTitle ? " · " + item.projectTitle : ""}${item.state === "due" ? " · Zamanı geldi" : ""}</small></div>
                <button type="button" class="btn g s" disabled=${pending} aria-label=${"Hatırlatmayı kaldır · " + item.title} onClick=${() => removeReminder(item)}>Kaldır</button>
              </li>`)}</ul>` : html`<small>Henüz hatırlatma yok.</small>`}
            </section>`}
          </div>`}
        </div>

        <footer class="gm-dot-realtime-footer">
          <form class="gm-dot-composer" onSubmit=${sendText}>
            <textarea ref=${composerRef} class="in" rows="1" aria-label="Dot’a mesaj"
              placeholder="Fikrini yaz, görev ver veya soru sor…"
              maxlength="4000" value=${draft} onInput=${handleComposerInput} onKeyDown=${handleComposerKeyDown}></textarea>
            <div class="gm-dot-composer-acts">
              ${draft.trim().length >= 8 && html`<button type="button" class="btn g s gm-dot-task-btn" disabled=${!!pending}
                title=${project ? "Bu metni doğrudan Kod Ajanı görevi olarak hazırla" : "Bu metni doğrudan Stüdyo üretimine gönder"}
                onClick=${triggerTaskProposal}>
                <${Icon} n="code" s=${13}/> ${project ? "Kod görevi" : studio ? "Stüdyo" : "Başlat"}
              </button>`}
              <button type="submit" class="btn s gm-dot-send-btn" disabled=${pending || status === "connecting" || !draft.trim()}>
                <${Icon} n="send" s=${14}/> <span>${pending === "chat" ? "…" : "Gönder"}</span>
              </button>
            </div>
          </form>
          <div class="gm-dot-footer-tools" role="toolbar" aria-label="Hızlı araçlar">
            <button type="button" class="gm-dot-tool" onClick=${() => stageApi?.openStage("mail")}><${Icon} n="mail" s=${13}/><span>Mail</span></button>
            <button type="button" class="gm-dot-tool" onClick=${() => stageApi?.openStage("notlar")}><${Icon} n="edit" s=${13}/><span>Notlar</span></button>
            <button type="button" class="gm-dot-tool" onClick=${() => stageApi?.openStage("sunum")}><${Icon} n="layers" s=${13}/><span>Sunum</span></button>
            <button type="button" class=${"gm-dot-tool" + (remindersOpen ? " is-on" : "")} aria-expanded=${remindersOpen} onClick=${() => setRemindersOpen(!remindersOpen)}>
              <${Icon} n="bell" s=${13}/><span>Hatırlatma</span>${reminderCount > 0 && html`<b class="gm-dot-tool-badge">${reminderCount}</b>`}
            </button>
            <button type="button" class="gm-dot-tool" disabled=${!!pending} onClick=${runLiveVerify}><${Icon} n="globe" s=${13}/><span>Kontrol</span></button>
          </div>
        </footer>
      </aside>`;
    }
    return { DotHost, DotButton };
  };
})();
