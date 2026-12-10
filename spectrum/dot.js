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
  const closeVoice = connection => {
    if (!connection) return;
    clearTimeout(connection.timeout);
    connection.abort.abort();
    connection.stream?.getTracks().forEach(track => track.stop());
    connection.channel?.close();
    connection.peer?.close();
  };

  window.GitmappDot = function ({ React, html, Icon, api, Questions, device, onEvent }) {
    const { useEffect, useRef, useState } = React;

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
      const trigger = useRef(null);
      const dismiss = () => {
        setOpen(false);
        trigger.current?.focus();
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
        const fromNotification = () => {
          const hash = location.hash.slice(1);
          const params = new URLSearchParams(hash.split("?")[1] || "");
          const id = params.get("dot");
          if (!id || !/^[A-Za-z0-9_-]{8,128}$/.test(id)) return;
          trigger.current = null;
          setReminder(id);
          setOpen(true);
          params.delete("dot");
          history.replaceState(null, "", "#" + hash.split("?")[0] + (params.size ? "?" + params : ""));
        };
        addEventListener("gm:dot-open", reveal);
        addEventListener("hashchange", fromNotification);
        fromNotification();
        return () => {
          removeEventListener("gm:dot-open", reveal);
          removeEventListener("hashchange", fromNotification);
        };
      }, []);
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
      if (!open) return null;
      return html`<${DotPanel} key=${user.id + ":" + (project || "live")} project=${project} projects=${projects}
        studio=${project ? null : studioSession} liveScreen=${liveScreen} studioBridge=${studio} setProject=${setProject} reminder=${reminder} clearReminder=${() => setReminder("")} close=${dismiss} hostError=${error}
        openCall=${() => { dismiss(); openCall(); }}/>`;
    }

    function DotPanel({ project, projects, setProject, reminder, clearReminder, close, hostError, studio, liveScreen, studioBridge, openCall }) {
      const [snapshot, setSnapshot] = useState(null), [messages, setMessages] = useState([]);
      const [status, setStatus] = useState("closed"), [muted, setMuted] = useState(false);
      const [draft, setDraft] = useState(""), [pending, setPending] = useState(null);
      const [proposal, setProposal] = useState(null), [remindersOpen, setRemindersOpen] = useState(!!reminder);
      const [manual, setManual] = useState(false), [title, setTitle] = useState(""), [when, setWhen] = useState("");
      const [notice, setNotice] = useState(""), [error, setError] = useState(""), [unlockAudio, setUnlockAudio] = useState(false);
      const [pushSetup, setPushSetup] = useState(null);
      const [voiceFailed, setVoiceFailed] = useState(false);
      const [docked, setDocked] = useState(() => { try { return localStorage.getItem("gmDotDocked") === "1"; } catch { return false; } });
      const [policy, setPolicy] = useState(() => { try { return localStorage.getItem("gmDotPolicy") || "auto"; } catch { return "auto"; } });
      const [sysCtx, setSysCtx] = useState(null);
      const [liveCheck, setLiveCheck] = useState(null);
      const voice = useRef(null), audio = useRef(null), log = useRef(null), panel = useRef(null);
      const lifetime = useRef(null), work = useRef(null), working = useRef(false), latestMessages = useRef([]);
      const inputTimes = useRef(new Map());
      const followLog = useRef(true), stateRequest = useRef(0), reminderTarget = useRef(reminder);
      const sentStudioProposals = useRef(new Set());
      const proposalRef = useRef(null); proposalRef.current = proposal;
      const policyRef = useRef(policy); policyRef.current = policy;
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
      }, [messages]);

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
        if (p.kind === "new_project" || !project) {
          const text = p.text.trim();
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
          const desc = studioBridge.describe ? studioBridge.describe() : null;
          return { state: studioBridge.status(studioRef.current?.id), screen: desc };
        }
        if (item.name === "hatirlatma_ekle") {
          const result = await request("POST", "/reminders", { ...context, id: item.call_id, title: args?.title, at: args?.at });
          setRemindersOpen(true);
          load().catch(() => {});
          return { state: "kaydedildi", title: result.title, at: date.format(result.due) };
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
      const sendText = async event => {
        event.preventDefault();
        const text = draft.trim();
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
            const { proposal: suggested, uiActions, failoverNote, ...reply } = await request("POST", "/chat", {
              ...entry, ...context, zone, policy, screen, liveScreen: desc, lastError: desc?.lastError || error || ""
            });
            mergeMessages([entry, { ...reply, uiActions, failoverNote, final: true }]);
            if (failoverNote) setNotice(failoverNote);
            let handledStart = false;
            if (Array.isArray(uiActions) && uiActions.length && window.GitmappDotBridge) {
              window.GitmappDotBridge.runActions(uiActions, null, {
                startNewProject: act => { handledStart = true; return runStudioTaskNow(act.prompt, act.kind || "app", true); },
                studioControl: act => studioBridge.configure?.(act.action),
                approvePending: () => executePendingProposal()
              });
            }
            if (suggested && !(handledStart && suggested.kind === "new_project")) {
              setProposal({ ...suggested, id: entry.id });
            }
          }
          setDraft(current => current.trim() === text ? "" : current);
        });
      };
      const approveStudio = () => {
        const text = proposal.text.trim();
        if (sentStudioProposals.current.has(proposal.id)) return;
        sentStudioProposals.current.add(proposal.id);
        const isNew = proposal.kind === "new_project" || !studioBridge.current();
        const kind = proposal.targetKind || "app";
        const template = proposal.template || "";
        setProposal(null);
        if (draft.trim() === text) setDraft("");
        runStudioTaskNow(text, kind, isNew, template);
      };
      const approve = () => (!project || proposal?.kind === "new_project") ? approveStudio() : action("work", async () => {
        const result = await request("POST", "/work", { ...proposal, project });
        setWork(result);
        if (draft.trim() === proposal.text) setDraft("");
        setProposal(null);
        setNotice(result.queued ? "Ek istek, mevcut işin ardından aynı dala alınacak." : "İstek Kod Ajanı’na gönderildi.");
      });
      const approveReminder = () => action("reminder", async () => {
        const { id, title, at } = proposal;
        await request("POST", "/reminders", { ...context, id, title, at });
        setProposal(null);
        setRemindersOpen(true);
        await load();
        setNotice("Hatırlatma kaydedildi.");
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
      const phase = { closed: "Hazır · Yazabilir veya konuşabilirsin", connecting: "Ses bağlanıyor…", ready: "Canlı ses aktif · Konuşabilirsin", listening: "Seni dinliyor…", speaking: "Dot yanıtlıyor…" };
      const conn = sysCtx?.capabilities?.connectors;
      const lastLive = sysCtx?.capabilities?.lastHostingerDeploy?.liveUrl;
      const stageIdx = lastLive ? 5 : liveScreen?.hasDocument ? 3 : liveScreen?.busy ? 2 : liveScreen?.studioOpen ? 2 : 1;
      const runStageAction = stage => {
        if (stage === 1) location.hash = "#ana";
        else if (stage === 2) {
          if (draft.trim().length >= 8) runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
          else location.hash = "#studio";
        } else if (stage === 3) studioBridge.configure?.("onizleme_ac");
        else if (stage === 4) studioBridge.configure?.("kontrol_et");
        else if (stage === 5) studioBridge.configure?.("yayin_hazirla");
      };
      return html`<aside role="dialog" aria-modal="false" aria-label="Dot çalışma asistanı" class=${"gm-dot" + (docked ? " is-docked" : "")} ref=${panel} tabindex="-1"
        onKeyDown=${event => { if (event.key === "Escape") { event.stopPropagation(); close(); } }}>
        <header class="gm-dot-head">
          <span class=${"gm-dot-mark" + (ready ? " is-live" : "")} aria-hidden="true"><${Icon} n=${ready ? "mic" : "sparkles"} s=${17}/></span>
          <div class="gm-dot-heading">
            <h2>Dot</h2>
            <p role="status">${muted ? "Mikrofon sessizde" : phase[status]}</p>
          </div>
          <button type="button" class="gm-dot-policy" data-policy=${policy} onClick=${togglePolicy}
            title=${policy === "auto" ? "Auto mod: güvenli yeni proje, tasarım ve gezinme adımlarını anında başlatır; yayın ve hesap işlemleri her zaman onaylıdır" : "Onaylı mod: her görevden önce onay ister (sesle 'Onay verdim' diyebilirsin)"}>
            ${policy === "auto" ? "⚡ Auto" : "✓ Onaylı"}
          </button>
          <button type="button" class="btn g s" onClick=${toggleDocked} aria-label=${docked ? "Dot penceresini küçült" : "Dot penceresini sağa sabitle"} title=${docked ? "Yüzen pencereye dön" : "Sağa sabitle"}>
            <${Icon} n=${docked ? "minimize" : "maximize"} s=${15}/>
          </button>
          <button type="button" class="btn g s" onClick=${close} aria-label="Dot’u kapat"><${Icon} n="x" s=${16}/></button>
        </header>
        <div class="gm-dot-realtime-controls">
          <select class="in" aria-label="Kod projesi" value=${project} disabled=${pending || !projects} onChange=${event => setProject(event.target.value)}>
            <option value="">${studio ? studio.title + " · Stüdyo" : (liveScreen?.viewTitle ? liveScreen.viewTitle + " · Yeni proje" : "Yeni proje · Stüdyo")}</option>${projectOptions.map((item, index) => html`<option key=${item.id} value=${item.id}>${projectLabels[index]}${projectLabels.indexOf(projectLabels[index]) !== projectLabels.lastIndexOf(projectLabels[index]) ? " · " + item.id.slice(-6) : ""}</option>`)}
          </select>
          ${status === "closed"
            ? html`<button type="button" class="btn g s gm-dot-voice-btn" disabled=${!snapshot?.voice || !voiceAvailable} onClick=${startVoice} aria-label="Sesli görüşmeyi başlat"><${Icon} n="mic" s=${15}/> Ses</button>`
            : html`<button type="button" class="btn g s gm-dot-voice-btn is-live" onClick=${() => stopVoice()} aria-label="Sesli görüşmeyi kapat"><${Icon} n="mic" s=${15}/> Kapat</button>`}
          ${ready && html`<button type="button" class="btn g s" aria-pressed=${muted} aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"} onClick=${toggleMute}><${Icon} n=${muted ? "volumeX" : "volume"} s=${15}/></button>`}
        </div>
        <nav class="gm-dot-stages" aria-label="Uçtan uca proje aşamaları">
          ${[[1, "1. Fikir"], [2, "2. Üretim"], [3, "3. Önizle"], [4, "4. Kontrol"], [5, "5. Yayın"]].map(([n, l]) => html`<button type="button" key=${n}
            class=${"gm-dot-stage" + (stageIdx === n ? " on" : stageIdx > n ? " done" : "")}
            onClick=${() => runStageAction(n)}>${l}</button>`)}
        </nav>
        ${sysCtx && html`<div class="gm-dot-status-strip" aria-label="Dot sistem bilgisi">
          <span class="gm-dot-pill">${liveScreen?.viewTitle || "Stüdyo"}</span>
          <span class="gm-dot-pill">${sysCtx.capabilities.skillsCatalogCount}+ beceri</span>
          ${conn?.github && html`<span class="gm-dot-pill">GitHub ✓</span>`}
          ${conn?.hostinger && html`<span class="gm-dot-pill">Hostinger ✓</span>`}
          ${lastLive && html`<a class="gm-dot-pill" href=${lastLive} target="_blank" rel="noopener noreferrer">Canlı ↗</a>`}
        </div>`}
        <audio ref=${audio} autoplay playsinline></audio>
        ${unlockAudio && html`<button type="button" class="btn g s" onClick=${() => audio.current.play().then(() => setUnlockAudio(false)).catch(() => setError("Tarayıcı ses oynatmaya izin vermedi."))}>Sesi dinle</button>`}
        ${snapshot && (!snapshot.voice || !voiceAvailable) && html`<p class="gm-dot-realtime-note">${!voiceAvailable ? "Bu cihazda mikrofon kullanılamıyor. Yazılı sohbetle devam edebilirsin." : "Sesli görüşme için OpenAI Realtime anahtarı gerekir; yazılı sohbet aktif."}</p>`}
        ${(error || hostError) && html`<p class="gm-dot-alert" role="alert">${error || hostError}</p>`}
        ${showBrowserVoice && html`<div class="gm-dot-realtime-note"><button type="button" class="btn g s" onClick=${openCall}>Tarayıcı sesine geç</button></div>`}
        ${notice && html`<p class="gm-dot-realtime-note" role="status">${notice}</p>`}
        <div class="gm-dot-body">
          <div class="gm-dot-log" ref=${log} role="log" aria-label="Dot sohbeti" tabindex="0" onScroll=${event => {
            const el = event.currentTarget;
            followLog.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32;
          }}>
            ${!messages.length && html`<p class="gm-dot-realtime-note">Merhaba! Sıfırdan yeni uygulama/site kurmak, açık projeyi geliştirmek, hataları çözmek veya yayına hazırlamak için konuşabilir ya da yazabilirsin.</p>`}
            ${messages.map(item => html`<div key=${item.id} class=${"gm-dot-msg " + item.role} aria-live=${item.final ? undefined : "off"}>
              <b>${item.role === "user" ? "Sen" : "Dot"}</b>
              <p>${item.text}</p>
              ${item.uiActions?.length > 0 && html`<div class="gm-dot-msg-meta">${item.uiActions.map((a, idx) => html`<span key=${idx} class="gm-dot-pill">🧭 ${a.label}</span>`)}</div>`}
              ${item.failoverNote && html`<div class="gm-dot-msg-meta"><span class="gm-dot-pill">⚡ Yedek modelle devam edildi</span></div>`}
            </div>`)}
          </div>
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
          ${proposal?.kind === "reminder" && html`<section class="gm-dot-work" aria-label="Hatırlatma önerisi">
            <b>${proposal.title}</b>
            <time datetime=${proposal.at}>${date.format(Date.parse(proposal.at))}</time>
            <div class="gm-dot-actions"><button type="button" class="btn s" disabled=${pending} onClick=${approveReminder}>Hatırlatmayı kaydet</button>
              <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
          </section>`}
          ${proposal && proposal.kind !== "reminder" && html`<section class="gm-dot-work" aria-label="Görev isteğini onayla">
            <b>${proposal.kind === "new_project" ? "Yeni Stüdyo Projesi" : `${projectName} · ${!project ? "Stüdyo isteği" : active(current?.status) ? "İşe ek istek" : "Kod isteği"}`}</b>
            <textarea class="in" aria-label="Onaylanacak görev isteği" rows="2" maxlength="4000" value=${proposal.text}
              onInput=${event => setProposal({ ...proposal, text: event.target.value })}></textarea>
            <div class="gm-dot-actions"><button type="button" class="btn s" disabled=${pending || proposal.text.trim().length < 8}
              onClick=${approve}>${proposal.kind === "new_project" || !studio && !project ? "Yeni Projeyi Başlat" : !project ? "Onayla ve Stüdyo’ya gönder" : active(current?.status) ? "Onayla ve sıraya al" : "Onayla ve gönder"}</button>
              <button type="button" class="btn g s" disabled=${pending} onClick=${() => setProposal(null)}>Vazgeç</button></div>
          </section>`}
          ${remindersOpen && html`<section class="gm-dot-work" aria-label="Hatırlatmalar">
            <header><b>Hatırlatmalar</b><button type="button" class="btn g s" onClick=${() => setRemindersOpen(false)}>Kapat</button></header>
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
        </div>
        <footer class="gm-dot-realtime-footer">
          <form class="gm-dot-composer" onSubmit=${sendText}>
            <input class="in" aria-label="Dot’a mesaj" placeholder="Fikrini söyle, yeni proje başlat veya görev ver…" maxlength="4000" value=${draft} onInput=${event => setDraft(event.target.value)}/>
            <button type="submit" class="btn s" disabled=${pending || status === "connecting" || !draft.trim()}>Gönder</button>
          </form>
          <div class="gm-dot-footer-tools">
            <button type="button" class="btn g s" aria-expanded=${remindersOpen} onClick=${() => setRemindersOpen(!remindersOpen)}><${Icon} n="bell" s=${14}/> Hatırlatmalar</button>
            <button type="button" class="btn g s" disabled=${!!pending} onClick=${runLiveVerify}><${Icon} n="globe" s=${14}/> Canlı Kontrol</button>
            <button type="button" class="btn g s" disabled=${pending || draft.trim().length < 8}
              onClick=${() => {
                if (policy === "auto" && !project) runStudioTaskNow(draft.trim(), "app", !studioBridge.current());
                else setProposal({ id: crypto.randomUUID(), kind: !project && !studioBridge.current() ? "new_project" : "work", targetKind: "app", text: draft.trim() });
              }}><${Icon} n="code" s=${14}/> ${project ? "Kod görevi" : studio ? "Stüdyo’ya ver" : "Yeni proje başlat"}</button>
          </div>
        </footer>
      </aside>`;
    }
    return { DotHost, DotButton };
  };
})();
