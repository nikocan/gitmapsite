(function (root) {
  "use strict";
  // OpenAI SDP is exchanged by the authenticated application API. No browser key.
  function createSession(options = {}) {
    const abort = new AbortController(), calls = new Set(), saved = new Set(), output = new Map();
    let closed = false, opened = false, peer, channel, stream, disconnectTimer, model = "", muted = false;
    let responding = false, pendingResponse = false, pendingConfig, pendingTools = 0, listening = false;
    const audio = options.audioElement || new Audio();
    audio.autoplay = true; audio.playsInline = true;
    let resolveReady, rejectReady;
    const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
    ready.catch(() => {});
    const state = value => { if (!closed) options.onState?.(value); };
    const send = event => {
      if (closed || channel?.readyState !== "open") return false;
      try { channel.send(JSON.stringify(event)); return true; } catch { return false; }
    };
    const respond = config => {
      if (closed) return;
      if (responding || listening || pendingTools) { pendingResponse = true; pendingConfig = config; return; }
      pendingResponse = false;
      if (send({ type: "response.create", ...(config ? { response: config } : {}) })) responding = true;
    };
    const finalTranscript = (role, id, text) => {
      const clean = String(text || "").trim().slice(0, 4000), key = role + ":" + id;
      if (!clean || saved.has(key)) return;
      saved.add(key);
      if (role === "assistant") options.onOutputTranscriptFinal?.(clean, id);
      else options.onInputTranscriptFinal?.(clean, id);
    };
    const finish = error => {
      if (closed) return;
      // Persist only output already heard/received, before detaching the owner.
      for (const [id, text] of output) finalTranscript("assistant", id, text);
      output.clear(); closed = true;
      clearTimeout(deadline); clearTimeout(disconnectTimer); abort.abort();
      if (channel) { channel.onopen = channel.onclose = channel.onerror = channel.onmessage = null; try { channel.close(); } catch { } }
      if (peer) { peer.ontrack = peer.onconnectionstatechange = null; try { peer.close(); } catch { } }
      for (const track of stream?.getTracks?.() || []) { track.onended = null; try { track.stop(); } catch { } }
      try { audio.pause(); audio.srcObject = null; } catch { }
      if (!opened) rejectReady(error || Object.assign(new Error("Ses bağlantısı iptal edildi."), { name: "AbortError" }));
      if (error) options.onError?.(error);
      options.onClose?.(error || null);
    };
    const fail = message => finish(message instanceof Error ? message : new Error(message));
    const deadline = setTimeout(() => fail("Ses bağlantısı zamanında kurulamadı. Mikrofon iznini ve OpenAI bağlantını kontrol et."), 25000);
    async function onMessage(message) {
      if (closed) return;
      let event; try { event = JSON.parse(message.data); } catch { return; }
      if (event.type === "error") {
        if (event.error?.code !== "conversation_already_has_active_response") fail("OpenAI ses isteği tamamlanamadı. Yeniden deneyebilirsin.");
        return;
      }
      if (event.type === "input_audio_buffer.speech_started") { listening = true; state("listening"); }
      if (event.type === "input_audio_buffer.speech_stopped") { listening = false; state("ready"); }
      if (event.type === "output_audio_buffer.started") state("speaking");
      if (["output_audio_buffer.stopped", "output_audio_buffer.cleared"].includes(event.type)) state(listening ? "listening" : "ready");
      if (event.type === "response.created") responding = true;
      if (event.type === "conversation.item.input_audio_transcription.completed" && event.item_id) finalTranscript("user", event.item_id, event.transcript);
      if (event.type === "response.output_audio_transcript.delta" && event.item_id && !saved.has("assistant:" + event.item_id)) {
        const text = ((output.get(event.item_id) || "") + (event.delta || "")).slice(0, 4000);
        output.set(event.item_id, text); options.onOutputTranscript?.(text, event.item_id);
      }
      if (event.type === "response.output_audio_transcript.done" && event.item_id) {
        output.delete(event.item_id); finalTranscript("assistant", event.item_id, event.transcript);
      }
      if (event.type !== "response.done") return;
      responding = false;
      if (event.response?.status === "failed") {
        fail("Sesli yanıt tamamlanamadı. Sohbetten devam edebilir veya tekrar bağlanabilirsin.");
        return;
      }
      if (event.response?.status === "completed") {
        const items = (event.response.output || []).filter(item => item.type === "function_call" && item.call_id && !calls.has(item.call_id));
        if (items.length) {
          pendingTools++;
          try {
            for (const item of items) {
              if (closed) return;
              if (calls.has(item.call_id)) continue;
              calls.add(item.call_id);
              let args, result;
              try { args = JSON.parse(item.arguments || "{}"); }
              catch { args = null; }
              try { result = args && options.onToolCall ? await options.onToolCall({ ...item, args }) : { error: "Araç isteği geçersiz veya bu oturumda kullanılamıyor." }; }
              catch { result = { error: "İşlem tamamlanamadı. İzinlerini ve ekrandaki durumu kontrol et." }; }
              if (closed) return;
              send({ type: "conversation.item.create", item: { type: "function_call_output", call_id: item.call_id, output: JSON.stringify(result ?? {}) } });
            }
          } finally { pendingTools--; }
          respond(options.toolResponse);
        }
      }
      if (pendingResponse) respond(pendingConfig);
    }
    const session = {
      ready,
      get active() { return !closed; },
      get model() { return model; },
      close() { finish(); },
      setMuted(value) { muted = !!value; for (const track of stream?.getAudioTracks?.() || []) track.enabled = opened && !muted && !closed; },
      async resumeAudio() { if (closed) return false; try { await audio.play(); return !closed; } catch { return false; } },
      sendText(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean || !send({ type: "conversation.item.create", item: { type: "message", role: "user", content: [{ type: "input_text", text: clean }] } })) return false;
        respond(); return true;
      }
    };
    async function connect() {
      // Callers can assign the session before any callback fires.
      await Promise.resolve();
      if (closed) return;
      state("connecting");
      try {
        if (!root.navigator?.mediaDevices?.getUserMedia || typeof root.RTCPeerConnection !== "function") throw new Error("Bu cihazda canlı ses bağlantısı desteklenmiyor. Yazarak devam edebilirsin.");
        stream = await root.navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        if (closed) { for (const track of stream.getTracks()) track.stop(); return; }
        peer = new root.RTCPeerConnection();
        peer.ontrack = event => {
          if (closed) return;
          audio.srcObject = event.streams[0] || new root.MediaStream([event.track]);
          audio.play().catch(() => { if (!closed) options.onPlaybackBlocked?.(); });
        };
        for (const track of stream.getAudioTracks()) {
          track.enabled = false;
          track.onended = () => fail("Mikrofon bağlantısı kesildi. Yeniden bağlayıp görüşmeyi başlat.");
          peer.addTrack(track, stream);
        }
        channel = peer.createDataChannel("oai-events");
        channel.onmessage = event => { void onMessage(event); };
        channel.onclose = () => fail("Ses bağlantısı kapandı. Yeniden başlatabilirsin.");
        channel.onerror = () => fail("Ses bağlantısı kurulamadı. Yeniden başlatabilirsin.");
        channel.onopen = () => {
          if (closed || opened) return;
          opened = true; clearTimeout(deadline);
          const history = typeof options.history === "function" ? options.history() : options.history;
          for (const item of (Array.isArray(history) ? history : []).filter(item => ["user", "assistant"].includes(item?.role)).slice(-20)) {
            const text = String(item.content ?? item.text ?? "").trim().slice(0, 4000);
            if (text) send({ type: "conversation.item.create", item: { type: "message", role: item.role, content: [{ type: item.role === "assistant" ? "output_text" : "input_text", text }] } });
          }
          session.setMuted(muted); state("ready"); resolveReady(session);
          if (options.assistantGreeting) {
            // A user explicitly started the call. The greeting must never invoke an action.
            respond({ tools: [], tool_choice: "none", instructions:
              "Türkçe, yalnızca kısa bir karşılama söyle. Örneğin Merhaba, seni dinliyorum. Geçmişi okuma ve işlem yapma." });
          }
        };
        peer.onconnectionstatechange = () => {
          if (closed) return;
          clearTimeout(disconnectTimer);
          if (peer.connectionState === "failed") fail("Ses bağlantısı koptu. Yeniden başlatabilirsin.");
          else if (peer.connectionState === "disconnected") disconnectTimer = setTimeout(() => fail("Ses bağlantısı kesildi. Bağlantını kontrol edip yeniden başlat."), 5000);
        };
        const offer = await peer.createOffer();
        if (closed) return;
        await peer.setLocalDescription(offer);
        if (closed) return;
        const answer = await options.connect({ sdp: peer.localDescription?.sdp || offer.sdp, signal: abort.signal });
        if (closed) return;
        if (answer?.provider !== "openai-realtime" || typeof answer.sdp !== "string" || !/^v=0\r?\n/.test(answer.sdp)) throw new Error("OpenAI geçerli bir ses bağlantısı döndürmedi.");
        model = String(answer.model || "").slice(0, 120);
        await peer.setRemoteDescription({ type: "answer", sdp: answer.sdp });
      } catch (error) {
        if (!closed) fail(["NotAllowedError", "PermissionDeniedError"].includes(error?.name) ? new Error("Mikrofon iznini açıp yeniden dene.") : error);
      }
    }
    void connect();
    return session;
  }
  // Only send the answer back to the voice model. The phone response also
  // contains the mailbox, approvals and other UI state for local rendering.
  function createAssistantSession(options) {
    return createSession({
      ...options, assistantGreeting: true,
      async onToolCall(call) {
        if (call.name !== "agent_command" || typeof call.args?.message !== "string" || !call.args.message.trim()) {
          return { error: "Asistan isteği eksik." };
        }
        const result = await options.onToolCall(call);
        if (!result?.reply || result.error) return { error: "İşlem tamamlanamadı. Sohbeti kontrol et." };
        return { reply: String(result.reply).slice(0, 4000) };
      }
    });
  }
  root.GitmappOpenAIRealtime = { createSession, createAssistantSession };
})(typeof window !== "undefined" ? window : globalThis);
