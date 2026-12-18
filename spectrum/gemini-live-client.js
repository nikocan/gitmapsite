(function (root) {
  "use strict";

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function downsampleFloat32ToInt16(float32, inputSampleRate = 48000, targetRate = 16000) {
    const src = float32 || [];
    const len = src.length || 0;
    if (!len) return new Int16Array(0);
    const inRate = Math.max(8000, Number(inputSampleRate) || targetRate);
    const outRate = Math.max(8000, Number(targetRate) || 16000);
    if (inRate === outRate) {
      const exact = new Int16Array(len);
      for (let i = 0; i < len; i++) {
        const s = clamp(Number(src[i]) || 0, -1, 1);
        exact[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      return exact;
    }
    const ratio = inRate / outRate;
    const outLen = Math.max(1, Math.round(len / ratio));
    const result = new Int16Array(outLen);
    if (ratio > 1) {
      for (let i = 0; i < outLen; i++) {
        const start = Math.floor(i * ratio);
        const end = Math.min(len, Math.max(start + 1, Math.floor((i + 1) * ratio)));
        let sum = 0;
        for (let j = start; j < end; j++) sum += Number(src[j]) || 0;
        const avg = clamp(sum / (end - start), -1, 1);
        result[i] = avg < 0 ? Math.round(avg * 0x8000) : Math.round(avg * 0x7fff);
      }
    } else {
      for (let i = 0; i < outLen; i++) {
        const pos = Math.min(len - 1, i * ratio);
        const idx = Math.floor(pos);
        const frac = pos - idx;
        const a = Number(src[idx]) || 0;
        const b = Number(src[Math.min(len - 1, idx + 1)]) || a;
        const s = clamp(a + (b - a) * frac, -1, 1);
        result[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
    }
    return result;
  }

  function int16ToBase64(int16) {
    if (!int16 || !int16.length) return "";
    const view = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength);
    if (typeof root.btoa === "function") {
      let binary = "";
      const step = 0x4000;
      for (let i = 0; i < view.length; i += step) {
        binary += String.fromCharCode.apply(null, view.subarray(i, i + step));
      }
      return root.btoa(binary);
    }
    if (typeof Buffer !== "undefined") {
      return Buffer.from(view).toString("base64");
    }
    return "";
  }

  function base64ToInt16(b64) {
    const str = String(b64 || "").trim();
    if (!str) return new Int16Array(0);
    let bytes;
    if (typeof root.atob === "function") {
      const bin = root.atob(str);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else if (typeof Buffer !== "undefined") {
      bytes = new Uint8Array(Buffer.from(str, "base64"));
    } else {
      return new Int16Array(0);
    }
    const count = Math.floor(bytes.length / 2);
    const out = new Int16Array(count);
    const dv = new DataView(bytes.buffer, bytes.byteOffset, count * 2);
    for (let i = 0; i < count; i++) out[i] = dv.getInt16(i * 2, true);
    return out;
  }

  function parseLiveServerMessage(raw) {
    let msg = raw;
    if (typeof raw === "string") {
      try { msg = JSON.parse(raw); } catch { return null; }
    }
    if (!msg || typeof msg !== "object") return null;

    const sc = msg.serverContent || msg.server_content || null;
    const inTr = sc?.inputTranscription || sc?.input_transcription;
    const interimTr = sc?.interimInputTranscription || sc?.interim_input_transcription;
    const outTr = sc?.outputTranscription || sc?.output_transcription;
    const modelTurn = sc?.modelTurn || sc?.model_turn;
    const tc = msg.toolCall || msg.tool_call;
    const tcc = msg.toolCallCancellation || msg.tool_call_cancellation;
    const sr = msg.sessionResumptionUpdate || msg.session_resumption_update || null;
    const ga = msg.goAway || msg.go_away || null;

    const audioChunks = [];
    const textParts = [];
    const parts = Array.isArray(modelTurn?.parts) ? modelTurn.parts : [];
    for (const part of parts) {
      if (typeof part?.text === "string" && part.text && !part?.thought) {
        textParts.push(part.text);
      }
      const inline = part?.inlineData || part?.inline_data;
      if (inline?.data) {
        const mimeType = String(inline.mimeType || inline.mime_type || "audio/pcm;rate=24000");
        if (/audio/i.test(mimeType) || !mimeType) {
          const rateMatch = /rate=(\d+)/i.exec(mimeType);
          audioChunks.push({
            mimeType,
            data: String(inline.data),
            rate: rateMatch ? Number(rateMatch[1]) : 24000
          });
        }
      }
    }

    const rawCalls = Array.isArray(tc?.functionCalls || tc?.function_calls) ? (tc.functionCalls || tc.function_calls) : [];
    const toolCalls = rawCalls
      .filter((fc) => fc && fc.name)
      .map((fc) => ({
        id: String(fc.id || fc.callId || (fc.name + "-" + Date.now())),
        name: String(fc.name),
        args: fc.args && typeof fc.args === "object" ? fc.args : {}
      }));

    const cancelledIds = Array.isArray(tcc?.ids) ? tcc.ids.map((id) => String(id)).filter(Boolean) : [];
    const newHandle = sr?.newHandle || sr?.new_handle || "";

    return {
      setupComplete: !!(msg.setupComplete || msg.setup_complete),
      goAway: !!ga,
      goAwayTimeLeft: typeof (ga?.timeLeft || ga?.time_left) === "string" ? (ga.timeLeft || ga.time_left) : "",
      hasResumptionUpdate: !!sr,
      resumptionHandle: typeof newHandle === "string" ? newHandle : "",
      resumable: !!(sr?.resumable),
      hasInterimInputTranscript: !!interimTr,
      interimInputTranscript: typeof interimTr?.text === "string" ? interimTr.text : "",
      hasInputTranscript: !!inTr,
      inputTranscript: typeof inTr?.text === "string" ? inTr.text : "",
      inputTranscriptFinished: inTr?.finished === true,
      outputTranscript: typeof outTr?.text === "string" ? outTr.text : "",
      textParts: textParts.join(""),
      interactionStatus: typeof (sc?.interactionStatus || sc?.interaction_status) === "string" ? (sc.interactionStatus || sc.interaction_status) : "",
      audioChunks,
      interrupted: !!(sc?.interrupted),
      turnComplete: !!(sc?.turnComplete || sc?.turn_complete),
      toolCalls,
      toolCallCancellation: cancelledIds
    };
  }

  const WORKLET_PROCESSOR_CODE = `
    class GmMicPcmProcessor extends AudioWorkletProcessor {
      constructor() {
        super();
        this._buf = new Float32Array(1024);
        this._idx = 0;
      }
      process(inputs) {
        const ch = inputs && inputs[0] && inputs[0][0];
        if (!ch || !ch.length) return true;
        for (let i = 0; i < ch.length; i++) {
          this._buf[this._idx++] = ch[i];
          if (this._idx >= this._buf.length) {
            const copy = this._buf.slice(0);
            this.port.postMessage(copy, [copy.buffer]);
            this._idx = 0;
          }
        }
        return true;
      }
    }
    try { registerProcessor("gm-mic-pcm", GmMicPcmProcessor); } catch {}
  `;

  function computeRms(float32) {
    if (!float32 || !float32.length) return 0;
    let sum = 0;
    for (let i = 0; i < float32.length; i++) {
      const v = Number(float32[i]) || 0;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / float32.length) * 3.5);
  }

  function createGeminiLiveSession({
    wsUrl,
    audioContext = null,
    AudioContextCtor = null,
    WebSocketCtor = null,
    mediaDevices = null,
    onState = null,
    onInputTranscript = null,
    onInputTranscriptFinal = null,
    onOutputTranscript = null,
    onTurnComplete = null,
    onToolCall = null,
    onResumptionHandle = null,
    onGoAway = null,
    onLevel = null,
    onError = null,
    onClose = null
  } = {}) {
    if (!wsUrl) throw new Error("Gemini Live oturum adresi eksik.");
    const WS = WebSocketCtor || root.WebSocket;
    if (typeof WS !== "function") throw new Error("Bu tarayıcı WebSocket ses bağlantısını desteklemiyor.");
    const md = mediaDevices || root.navigator?.mediaDevices;
    if (!md?.getUserMedia) throw new Error("Mikrofon erişimi bu tarayıcıda desteklenmiyor.");
    const AC = AudioContextCtor || root.AudioContext || root.webkitAudioContext;

    const ownsAudioCtx = !audioContext || audioContext.state === "closed";
    const ac = !ownsAudioCtx ? audioContext : (AC ? new AC() : null);

    let outputGain = null;
    if (ac && typeof ac.createGain === "function") {
      try {
        outputGain = ac.createGain();
        outputGain.gain.value = 1;
        outputGain.connect(ac.destination);
      } catch {
        outputGain = null;
      }
    }

    let ws = null;
    let stream = null;
    let micSource = null;
    let processor = null;
    let workletNode = null;
    let workletUrl = "";
    let zeroGain = null;
    let muted = false;
    let closed = false;
    let setupReady = false;
    let openTimer = null;
    let micTimer = null;
    let micStarting = false;
    let workletWatchdog = null;
    let workletLoadTimer = null;
    let workletFrames = 0;
    let nextPlayAt = 0;
    let activeTurn = 0;
    let turnAudioCount = 0;
    let turnText = "";
    // Input transcription is an independent stream: model turnComplete and
    // interrupted do not mean the last input fragment has arrived.
    let inputSegment = 0;
    let inputText = "";
    let inputPreview = "";
    let inputAt = null;
    let lastInputAt = 0;
    let modelBusy = false;
    let interruptedTurnPending = false;
    let pendingTools = 0;
    let pendingContext = "";
    let lastContext = "";
    let latestResumptionHandle = "";
    let goAwayTriggered = false;
    let goAwayTimer = null;
    let goAwayDeadline = Infinity;
    let goAwayTimeLeft = "";
    let lastLevelAt = 0;
    let outputEpoch = 0;
    let resumePromise = null;
    let cancelResume = null;
    let audioBlocked = false;
    let readySettled = false;
    let resolveReady;
    let rejectReady;
    const readyPromise = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    // Closing before the caller awaits ready is intentional, not an unhandled rejection.
    readyPromise.catch(() => {});
    const pendingBuffers = [];
    const activeSources = new Set();
    const cancelledToolIds = new Set();
    const trackCleanups = [];

    function finishGoAway(force = false) {
      if (closed || !goAwayTriggered || (!force && (modelBusy || pendingTools || activeSources.size || pendingBuffers.length))) return false;
      close("", { goAway: true, timeLeft: goAwayTimeLeft, handle: latestResumptionHandle });
      return true;
    }

    function prepareGoAway(timeLeft) {
      goAwayTriggered = true;
      goAwayTimeLeft = timeLeft;
      const match = /^(\d+(?:\.\d+)?)s$/.exec(timeLeft);
      const available = match ? Math.min(Number(match[1]) * 1000, 120000) : 0;
      const deadline = Date.now() + Math.max(0, available - 250);
      // Repeated notices may shorten the window, never keep a dying socket alive.
      if (deadline < goAwayDeadline) {
        goAwayDeadline = deadline;
        clearTimeout(goAwayTimer);
        goAwayTimer = setTimeout(() => finishGoAway(true), Math.max(0, deadline - Date.now()));
      }
      try { onGoAway?.({ timeLeft, handle: latestResumptionHandle }); } catch { }
      if (!available) finishGoAway(true);
    }

    function finalizeInput(length = inputText.length) {
      const text = inputText.slice(0, length).trim();
      const final = { segment: inputSegment, text, at: inputAt ?? Date.now() };
      const hadPreview = !!inputPreview;
      // Advance before notifying the owner, so a repeated flush is idempotent.
      inputText = inputText.slice(length);
      inputPreview = "";
      if (!text) {
        if (!inputText) inputAt = null;
        if (hadPreview) {
          try { onInputTranscript?.("", inputSegment, false, { text: "", at: final.at, finished: true }); } catch { }
        }
        return false;
      }
      inputSegment += 1;
      lastInputAt = final.at;
      inputAt = inputText ? Math.max(Date.now(), lastInputAt + 1) : null;
      try { onInputTranscriptFinal?.(final); } catch { }
      return true;
    }

    function receiveInput(text, interim = false, finished = false) {
      if (closed) return;
      if (text && inputAt === null) inputAt = Math.max(Date.now(), lastInputAt + 1);
      if (interim) inputPreview = text;
      else {
        inputText += text;
        inputPreview = "";
        // Older models can omit finished. Keep their input until close, with
        // bounded, immutable segments rather than silently truncating at 4000.
        while (inputText.length > 4000) {
          let boundary = inputText.lastIndexOf(" ", 4000);
          if (boundary < 2000) boundary = /[\uD800-\uDBFF]/.test(inputText[3999]) ? 3999 : 4000;
          finalizeInput(boundary);
        }
      }
      try {
        onInputTranscript?.(text, inputSegment, interim, {
          text: (inputPreview || inputText).slice(0, 4000), at: inputAt,
          finished: !interim && finished
        });
      } catch { }
      if (!interim && finished) finalizeInput();
    }

    function flushContext() {
      if (closed || !setupReady || modelBusy || pendingTools || activeSources.size || pendingBuffers.length ||
          !pendingContext || !ws || ws.readyState !== WS.OPEN) return false;
      const text = pendingContext;
      try {
        ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text }] }], turnComplete: false } }));
        lastContext = text;
        pendingContext = "";
        return true;
      } catch { return false; }
    }

    function settleReady(error = null) {
      if (readySettled) return;
      readySettled = true;
      clearTimeout(openTimer);
      clearTimeout(micTimer);
      if (error) rejectReady(error);
      else resolveReady();
    }

    function stopTracks(value) {
      try { value?.getTracks?.().forEach(track => track.stop()); } catch { }
    }

    function reportAudioBlocked() {
      if (closed) return;
      setState("blocked");
      if (!audioBlocked) {
        audioBlocked = true;
        try { onError?.("Ses duraklatıldı. Ses düğmesine dokunarak devam edebilirsin."); } catch { }
      }
    }

    function isCtxPaused(c) {
      return !!(c && (c.state === "suspended" || c.state === "interrupted"));
    }

    function resumeCtx(c) {
      if (closed || !c || c.state === "closed") return Promise.resolve(false);
      if (!isCtxPaused(c)) {
        audioBlocked = false;
        flushPendingBuffers();
        return Promise.resolve(true);
      }
      if (resumePromise) return resumePromise;
      if (typeof c.resume === "function") {
        try {
          // Invoke resume in the opening user gesture, before yielding to a promise.
          const result = c.resume();
          const attempt = new Promise(resolve => {
            let settled = false;
            let resumeTimer;
            const finish = running => {
              if (settled) return;
              settled = true;
              clearTimeout(resumeTimer);
              cancelResume = null;
              if (!closed) {
                if (running) { audioBlocked = false; flushPendingBuffers(); }
                else if (setupReady) reportAudioBlocked();
              }
              resolve(!closed && running);
            };
            cancelResume = () => finish(false);
            // Some Safari versions leave resume pending until another gesture.
            resumeTimer = setTimeout(() => finish(false), 2000);
            Promise.resolve(result).then(() => finish(c.state === "running"), () => finish(false));
          });
          const tracked = attempt.finally(() => { if (resumePromise === tracked) resumePromise = null; });
          resumePromise = tracked;
          return resumePromise;
        } catch { if (setupReady) reportAudioBlocked(); }
      }
      return Promise.resolve(false);
    }

    if (ac) resumeCtx(ac);

    function scheduleBuffer(buf) {
      if (!ac || closed || !buf) return;
      const epoch = outputEpoch;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(outputGain || ac.destination);
      const now = ac.currentTime || 0;
      const startAt = Math.max(now + 0.01, nextPlayAt);
      nextPlayAt = startAt + (buf.duration || 0);
      activeSources.add(src);
      setState("speaking");
      src.onended = () => {
        activeSources.delete(src);
        try { src.disconnect(); } catch { }
        if (!closed && epoch === outputEpoch && activeSources.size === 0 && pendingBuffers.length === 0) {
          if (finishGoAway()) return;
          setState("ready");
          flushContext();
        }
      };
      try {
        src.start(startAt);
      } catch {
        activeSources.delete(src);
        try { src.disconnect(); } catch { }
        reportAudioBlocked();
      }
    }

    function flushPendingBuffers() {
      if (closed || !ac || ac.state !== "running" || !pendingBuffers.length) return;
      const batch = pendingBuffers.splice(0, pendingBuffers.length);
      for (const buf of batch) scheduleBuffer(buf);
    }

    const handleAcStateChange = () => {
      if (closed || !ac) return;
      if (ac.state === "running") {
        audioBlocked = false;
        flushPendingBuffers();
        if (setupReady && !activeSources.size && !pendingBuffers.length) setState("ready");
        return;
      }
      if (isCtxPaused(ac)) resumeCtx(ac);
      else if (ac.state === "closed") close("Ses bağlantısı kapandı. Yeniden başlatabilirsin.");
    };
    if (ac && typeof ac.addEventListener === "function") {
      try { ac.addEventListener("statechange", handleAcStateChange); } catch { }
    }

    function setState(st) {
      if (!closed) {
        try { onState?.(st); } catch { }
      }
    }

    function emitLevel(rms) {
      if (closed || typeof onLevel !== "function") return;
      const now = Date.now();
      if (now - lastLevelAt < 65) return;
      lastLevelAt = now;
      try { onLevel(muted ? 0 : rms); } catch { }
    }

    function pushMicFloat32(float32) {
      if (closed || !setupReady || muted || !ws || ws.readyState !== WS.OPEN) return;
      if (!float32 || !float32.length) return;
      emitLevel(computeRms(float32));
      const int16 = downsampleFloat32ToInt16(float32, ac?.sampleRate || 48000, 16000);
      if (!int16.length) return;
      const b64 = int16ToBase64(int16);
      if (!b64) return;
      try {
        ws.send(JSON.stringify({
          realtimeInput: {
            audio: { mimeType: "audio/pcm;rate=16000", data: b64 }
          }
        }));
      } catch { }
    }

    function clearOutputAudio() {
      outputEpoch += 1;
      pendingBuffers.length = 0;
      nextPlayAt = ac ? (ac.currentTime || 0) : 0;
      for (const src of activeSources) {
        src.onended = null;
        try { src.stop(); } catch { }
        try { src.disconnect(); } catch { }
      }
      activeSources.clear();
    }

    function playPcmChunk(b64, sampleRate = 24000) {
      if (!ac || closed) return;
      const int16 = base64ToInt16(b64);
      if (!int16.length) return;
      const rate = Math.max(8000, Math.min(96000, Number(sampleRate) || 24000));
      const buf = ac.createBuffer(1, int16.length, rate);
      const ch = buf.getChannelData(0);
      let sq = 0;
      for (let i = 0; i < int16.length; i++) {
        const s = int16[i] / 32768;
        ch[i] = s;
        sq += s * s;
      }
      if (typeof onLevel === "function") {
        try { onLevel(Math.min(1, Math.sqrt(sq / int16.length) * 3)); } catch { }
      }
      if (activeSources.size === 0 && pendingBuffers.length === 0 && typeof root?.dispatchEvent === "function" && typeof root?.CustomEvent === "function") {
        try { root.dispatchEvent(new root.CustomEvent("gm:audio-claim", { detail: { source: "geminiLive" } })); } catch { }
      }
      if (isCtxPaused(ac)) {
        pendingBuffers.push(buf);
        // Do not accumulate minutes of stale speech when Safari blocks playback.
        if (pendingBuffers.reduce((seconds, pending) => seconds + (pending.duration || 0), 0) > 20) {
          close("Ses devam edemedi. Görüşmeyi yeniden başlatabilirsin.");
          return;
        }
        setState("blocked");
        void resumeCtx(ac);
        return;
      }
      scheduleBuffer(buf);
    }

    function close(reason = "", meta = null) {
      if (closed) return;
      closed = true;
      setupReady = false;
      pendingContext = "";
      finalizeInput();
      cancelResume?.();
      settleReady(Object.assign(new Error(reason || "Sesli görüşme kapatıldı."), { name: meta?.errorName || (reason ? "LiveSessionError" : "AbortError"), ...(meta?.errorCode ? { code: meta.errorCode } : {}) }));
      clearTimeout(openTimer);
      clearTimeout(micTimer);
      clearTimeout(goAwayTimer);
      goAwayTimer = null;
      clearTimeout(workletWatchdog);
      clearTimeout(workletLoadTimer);
      workletWatchdog = null;
      clearOutputAudio();
      if (ac && typeof ac.removeEventListener === "function") {
        try { ac.removeEventListener("statechange", handleAcStateChange); } catch { }
      }
      try { workletNode?.port?.close?.(); } catch { }
      try { workletNode?.disconnect(); } catch { }
      try { processor?.disconnect(); } catch { }
      try { micSource?.disconnect(); } catch { }
      try { zeroGain?.disconnect(); } catch { }
      try { outputGain?.disconnect(); } catch { }
      if (workletUrl && typeof root.URL?.revokeObjectURL === "function") {
        try { root.URL.revokeObjectURL(workletUrl); } catch { }
      }
      if (root.__gmLiveWorkletRef === workletNode) {
        root.__gmLiveWorkletRef = null;
      }
      workletUrl = "";
      workletNode = null;
      processor = null;
      micSource = null;
      zeroGain = null;
      outputGain = null;
      if (stream) {
        trackCleanups.splice(0).forEach(cleanup => { try { cleanup(); } catch { } });
        stopTracks(stream);
        stream = null;
      }
      if (ws) {
        try {
          ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
          if (ws.readyState === WS.OPEN || ws.readyState === WS.CONNECTING) ws.close();
        } catch { }
        ws = null;
      }
      if (ownsAudioCtx && ac && typeof ac.close === "function") {
        try { Promise.resolve(ac.close()).catch(() => { }); } catch { }
      }
      try {
        onClose?.(reason, meta || { handle: latestResumptionHandle, goAway: goAwayTriggered });
      } catch { }
    }

    function startScriptProcessorFallback() {
      if (closed || processor || !ac || !micSource) return;
      if (typeof ac.createScriptProcessor !== "function") return;
      try {
        processor = ac.createScriptProcessor(2048, 1, 1);
        zeroGain = ac.createGain();
        zeroGain.gain.value = 0;
        processor.onaudioprocess = (ev) => {
          const input = ev.inputBuffer?.getChannelData?.(0);
          if (input && input.length) pushMicFloat32(input);
        };
        micSource.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(ac.destination);
      } catch { }
    }

    async function startMicCapture() {
      if (closed || !setupReady || processor || workletNode || micStarting || !stream) return;
      if (!ac || typeof ac.createMediaStreamSource !== "function") return;
      micStarting = true;
      try {
        resumeCtx(ac);
        micSource = ac.createMediaStreamSource(stream);
        const canWorklet = !!(
          ac.audioWorklet &&
          typeof ac.audioWorklet.addModule === "function" &&
          typeof root.AudioWorkletNode === "function" &&
          typeof root.Blob === "function" &&
          typeof root.URL?.createObjectURL === "function"
        );
        if (canWorklet) {
          try {
            const blob = new root.Blob([WORKLET_PROCESSOR_CODE], { type: "application/javascript" });
            workletUrl = root.URL.createObjectURL(blob);
            try {
              await Promise.race([
                ac.audioWorklet.addModule(workletUrl),
                new Promise((_, reject) => {
                  workletLoadTimer = setTimeout(() => reject(new Error("Mikrofon işleyicisi zamanında başlamadı.")), 1800);
                })
              ]);
            } finally {
              clearTimeout(workletLoadTimer);
              if (workletUrl) { try { root.URL.revokeObjectURL(workletUrl); } catch { } workletUrl = ""; }
            }
            if (closed || !micSource) return;
            workletFrames = 0;
            workletNode = new root.AudioWorkletNode(ac, "gm-mic-pcm");
            root.__gmLiveWorkletRef = workletNode;
            zeroGain = ac.createGain();
            zeroGain.gain.value = 0;
            workletNode.port.onmessage = (ev) => {
              const arr = ev?.data;
              if (arr && arr.length) {
                workletFrames += 1;
                pushMicFloat32(arr);
              }
            };
            micSource.connect(workletNode);
            workletNode.connect(zeroGain);
            zeroGain.connect(ac.destination);
            clearTimeout(workletWatchdog);
            workletWatchdog = setTimeout(() => {
              workletWatchdog = null;
              if (!closed && setupReady && !muted && workletNode && workletFrames === 0) {
                try { workletNode.port?.close?.(); } catch { }
                try { workletNode.disconnect(); } catch { }
                try { micSource?.disconnect(); } catch { }
                try { zeroGain?.disconnect(); } catch { }
                zeroGain = null;
                if (root.__gmLiveWorkletRef === workletNode) root.__gmLiveWorkletRef = null;
                workletNode = null;
                startScriptProcessorFallback();
              }
            }, 1500);
            return;
          } catch {
            try { workletNode?.port?.close?.(); } catch { }
            try { workletNode?.disconnect(); } catch { }
            try { zeroGain?.disconnect(); } catch { }
            try { micSource?.disconnect(); } catch { }
            zeroGain = null;
            if (root.__gmLiveWorkletRef === workletNode) root.__gmLiveWorkletRef = null;
            workletNode = null;
          }
        }
        startScriptProcessorFallback();
      } catch {
        startScriptProcessorFallback();
      } finally {
        micStarting = false;
      }
    }

    async function handleToolCalls(calls) {
      if (!calls?.length || closed || !ws || ws.readyState !== WS.OPEN) return;
      pendingTools += 1;
      try {
        const responses = [];
        for (const fc of calls) {
          if (closed) return;
          if (cancelledToolIds.has(fc.id)) {
            cancelledToolIds.delete(fc.id);
            continue;
          }
          let result;
          try {
            result = await onToolCall?.({
              call_id: fc.id,
              name: fc.name,
              args: fc.args || {},
              arguments: JSON.stringify(fc.args || {})
            });
          } catch (err) {
            result = { error: err?.message || "Araç çalıştırılamadı." };
          }
          if (cancelledToolIds.has(fc.id)) {
            cancelledToolIds.delete(fc.id);
            continue;
          }
          responses.push({
            id: fc.id,
            name: fc.name,
            response: { result: result ?? { ok: true } }
          });
        }
        if (responses.length && !closed && ws && ws.readyState === WS.OPEN) {
          try {
            ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
            modelBusy = true;
          } catch { }
        }
      } finally {
        pendingTools -= 1;
        flushContext();
      }
    }

    void (async () => {
      setState("connecting");
      // A permission sheet may never resolve. Bound readiness and clean a late grant.
      micTimer = setTimeout(() => {
        close("Mikrofon izni bekleniyor. İzin verdikten sonra yeniden başlatabilirsin.", { errorCode: "microphone_timeout", errorName: "MicrophoneTimeoutError" });
      }, 30000);
      try {
        const grantedStream = await md.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
        clearTimeout(micTimer);
        if (closed) { stopTracks(grantedStream); return; }
        stream = grantedStream;
        for (const track of stream.getAudioTracks?.() || []) {
          track.enabled = !muted;
          let muteTimer = null;
          const ended = () => {
            if (!closed) close("Mikrofon bağlantısı kesildi. Görüşmeyi yeniden başlatabilirsin.", { errorCode: "microphone_disconnected", errorName: "MicrophoneError" });
          };
          const trackMuted = () => {
            clearTimeout(muteTimer);
            muteTimer = setTimeout(() => {
              if (closed || muted || !track.muted) return;
              setState("blocked");
              try { onError?.("Mikrofon durakladı. Görüşmeyi yeniden başlatabilirsin."); } catch { }
            }, 2000);
          };
          const trackUnmuted = () => {
            clearTimeout(muteTimer);
            if (!closed && setupReady && !isCtxPaused(ac) && !activeSources.size && !pendingBuffers.length) setState("ready");
          };
          track.addEventListener?.("ended", ended);
          track.addEventListener?.("mute", trackMuted);
          track.addEventListener?.("unmute", trackUnmuted);
          trackCleanups.push(() => {
            clearTimeout(muteTimer);
            track.removeEventListener?.("ended", ended);
            track.removeEventListener?.("mute", trackMuted);
            track.removeEventListener?.("unmute", trackUnmuted);
          });
          if (track.muted) trackMuted();
        }
      } catch (err) {
        if (closed) return;
        const msg = ["NotAllowedError", "PermissionDeniedError"].includes(err?.name)
          ? "Tarayıcıdan mikrofon izni verip tekrar dene."
          : err?.name === "NotFoundError"
            ? "Mikrofon bulunamadı. Mikrofon bağla veya yaz."
            : "Mikrofon açılamadı.";
        settleReady(Object.assign(new Error(msg), { name: err?.name || "MicError" }));
        close(msg);
        return;
      }
      if (closed) return;
      resumeCtx(ac);

      ws = new WS(wsUrl);
        openTimer = setTimeout(() => {
          if (!readySettled && !closed) {
            const msg = "Gemini Live bağlantısı zamanında açılamadı.";
            close(msg);
          }
        }, 15000);

        ws.onopen = () => {
          if (closed) return;
          try {
            ws.send(JSON.stringify({ setup: {} }));
          } catch { close("Ses bağlantısı başlatılamadı. Yeniden deneyebilirsin."); }
        };

        ws.onerror = () => {
          if (closed) return;
          const msg = "Gemini Live ses bağlantısı kurulamadı.";
          try { onError?.(msg); } catch { }
          close(msg);
        };

        ws.onclose = () => {
          if (!closed) close("Ses bağlantısı kapandı.");
        };

        ws.onmessage = async (event) => {
          if (closed) return;
          let payload = event?.data;
          if (typeof Blob !== "undefined" && payload instanceof Blob) {
            try { payload = await payload.text(); } catch { return; }
          }
          if (closed) return;
          const parsed = parseLiveServerMessage(payload);
          if (!parsed) return;
          if (parsed.hasResumptionUpdate) {
            latestResumptionHandle = parsed.resumable ? parsed.resumptionHandle : "";
            try { onResumptionHandle?.(latestResumptionHandle); } catch { }
          }
          if (parsed.toolCallCancellation?.length) {
            for (const cid of parsed.toolCallCancellation) cancelledToolIds.add(cid);
          }
          if (parsed.goAway) {
            prepareGoAway(parsed.goAwayTimeLeft);
            if (closed) return;
          }
          if (parsed.setupComplete) {
            setupReady = true;
            flushContext();
            if (!readySettled) {
              setState("ready");
              void startMicCapture();
              settleReady();
            } else if (activeSources.size === 0 && pendingBuffers.length === 0) {
              setState("ready");
            }
          }
          if (parsed.interrupted) {
            modelBusy = true;
            interruptedTurnPending = true;
            clearOutputAudio();
            turnAudioCount = 0;
            turnText = "";
            activeTurn += 1;
            setState("listening");
          }
          if (parsed.hasInterimInputTranscript) {
            if (parsed.interimInputTranscript) modelBusy = true;
            receiveInput(parsed.interimInputTranscript, true);
          }
          if (parsed.hasInputTranscript) {
            receiveInput(parsed.inputTranscript, false, parsed.inputTranscriptFinished);
          }
          const textDelta = parsed.outputTranscript || parsed.textParts || "";
          if (textDelta) {
            modelBusy = true;
            turnText += textDelta;
            try { onOutputTranscript?.(textDelta, activeTurn); } catch { }
          }
          for (const chunk of parsed.audioChunks) {
            modelBusy = true;
            turnAudioCount += 1;
            playPcmChunk(chunk.data, chunk.rate);
          }
          if (parsed.toolCalls.length) {
            modelBusy = true;
            void handleToolCalls(parsed.toolCalls);
          }
          if (parsed.turnComplete) {
            // The completion of the interrupted old turn can arrive after
            // the next user's input, in a separate WebSocket message.
            modelBusy = parsed.interactionStatus === "IDLE" ? false : parsed.interactionStatus === "IN_PROGRESS" || interruptedTurnPending;
            interruptedTurnPending = false;
            const finished = { turn: activeTurn, hadAudio: turnAudioCount > 0, text: turnText.trim() };
            turnAudioCount = 0;
            turnText = "";
            activeTurn += 1;
            try { onTurnComplete?.(finished); } catch { }
            if (finishGoAway()) return;
            if (activeSources.size === 0 && pendingBuffers.length === 0) setState("ready");
            flushContext();
          }
        };
    })().catch(error => {
      if (closed) return;
      settleReady(error);
      close("Ses bağlantısı başlatılamadı. Yeniden deneyebilirsin.");
    });

    function sendClientContent(text, turnComplete = true) {
      const clean = String(text || "").trim();
      if (!clean || closed || !setupReady || !ws || ws.readyState !== WS.OPEN) return false;
      try {
        const context = turnComplete ? pendingContext : "";
        ws.send(JSON.stringify({
          clientContent: {
            turns: [{ role: "user", parts: [...(context ? [{ text: context }] : []), { text: clean }] }],
            turnComplete: !!turnComplete
          }
        }));
        if (turnComplete) {
          modelBusy = true;
          if (context) { lastContext = context; pendingContext = ""; }
        }
        return true;
      } catch {
        return false;
      }
    }

    return {
      ready: readyPromise,
      sendText(text) {
        return sendClientContent(text, true);
      },
      announce(text) {
        return sendClientContent(text, true);
      },
      sendContext(text) {
        const clean = String(text || "").trim();
        if (!clean || closed) return false;
        if (clean === lastContext) { pendingContext = ""; return true; }
        pendingContext = clean;
        // clientContent interrupts generation even with turnComplete:false.
        // Send only at a server-confirmed idle boundary (or with the next
        // explicit user turn), not between input and its first model output.
        return true;
      },
      flushTranscripts: () => !closed && finalizeInput(),
      setMuted(next) {
        muted = !!next;
        if (stream) {
          stream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
        }
        if (muted && setupReady && !closed && ws && ws.readyState === WS.OPEN) {
          try {
            ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
          } catch { }
        }
        return muted;
      },
      isMuted: () => muted,
      resumeAudio: () => resumeCtx(ac),
      isClosed: () => closed,
      getStream: () => stream,
      getResumptionHandle: () => latestResumptionHandle,
      close
    };
  }

  function createSession(options = {}) {
    if (typeof options.connect !== "function") throw new Error("Ses bağlantısı eksik.");
    const abort = new AbortController();
    let closed = false;
    let muted = false;
    let inner = null;
    let model = "";
    let stateValue = "connecting";
    let resolveReady, rejectReady;
    const ready = new Promise((res, rej) => { resolveReady = res; rejectReady = rej; });
    const setState = (st) => {
      stateValue = st;
      try { options.onState?.(st); } catch {}
    };
    const close = (reason) => {
      if (closed) return;
      closed = true;
      abort.abort();
      try { inner?.close?.(); } catch {}
      inner = null;
      setState("closed");
      if (reason instanceof Error) rejectReady?.(reason);
      else resolveReady?.(session);
      try { options.onClose?.(reason); } catch {}
    };
    const fail = (err) => {
      const error = err instanceof Error ? err : new Error(String(err || "Canlı ses bağlantısı kurulamadı."));
      try { options.onError?.(error); } catch {}
      close(error);
    };
    const session = {
      ready,
      close: () => close(),
      setMuted: (next) => {
        muted = !!next;
        try { inner?.setMuted?.(muted); } catch {}
        return muted;
      },
      isMuted: () => muted,
      sendText: (text) => inner?.sendText?.(text) || false,
      sendContext: (text) => inner?.sendContext?.(text) || false,
      sendEvent: (ev) => {
        if (ev?.type === "response.create") return true;
        if (ev?.text) return inner?.sendText?.(ev.text) || false;
        return false;
      },
      replayAudio: () => inner?.resumeAudio?.(),
      resumeAudio: () => inner?.resumeAudio?.(),
      provider: () => "gemini-live",
      model: () => model,
      state: () => stateValue,
    };

    (async () => {
      try {
        setState("connecting");
        const answer = await options.connect({ signal: abort.signal });
        if (closed) return;
        if (!answer || answer.provider !== "gemini-live" || typeof answer.wsUrl !== "string" || !answer.wsUrl) {
          throw new Error("Antigravity canlı ses oturumu başlatılamadı.");
        }
        model = String(answer.model || "").slice(0, 120);
        let readySettled = false;
        inner = createGeminiLiveSession({
          wsUrl: answer.wsUrl,
          audioContext: options.audioContext || null,
          AudioContextCtor: options.AudioContextCtor || null,
          WebSocketCtor: options.WebSocketCtor || null,
          mediaDevices: options.mediaDevices || null,
          onState: (st) => {
            if (closed) return;
            if (st === "ready" && !readySettled) {
              readySettled = true;
              const rawHistory = typeof options.history === "function" ? options.history() : options.history;
              const lines = (Array.isArray(rawHistory) ? rawHistory : [])
                .filter((item) => ["user", "assistant"].includes(item?.role))
                .slice(-12)
                .map((item) => `${item.role === "assistant" ? "Asistan" : "Kullanıcı"}: ${String(item.content ?? item.text ?? "").trim().slice(0, 600)}`)
                .filter(Boolean);
              if (lines.length) inner?.sendContext?.("[ÖNCEKİ SOHBET BAĞLAMI]\n" + lines.join("\n"));
              inner?.setMuted?.(muted);
              setState("ready");
              resolveReady(session);
              return;
            }
            setState(st);
          },
          onInputTranscript: options.onInputTranscript || null,
          onInputTranscriptFinal: options.onInputTranscriptFinal || null,
          onOutputTranscript: options.onOutputTranscript || null,
          onTurnComplete: (finished) => {
            if (closed) return;
            if (finished?.text) {
              try { options.onOutputTranscriptFinal?.(finished.text); } catch {}
            }
            try { options.onTurnComplete?.(finished); } catch {}
          },
          onToolCall: options.onToolCall
            ? async (call) => {
                let parsedArgs = call?.args && typeof call.args === "object" ? call.args : null;
                if (!parsedArgs && typeof call?.arguments === "string") {
                  try { parsedArgs = JSON.parse(call.arguments); } catch { parsedArgs = {}; }
                }
                parsedArgs = parsedArgs || {};
                return options.onToolCall({
                  ...call,
                  name: call.name,
                  args: parsedArgs,
                  arguments: typeof call?.arguments === "string" ? call.arguments : JSON.stringify(parsedArgs)
                });
              }
            : null,
          onResumptionHandle: options.onResumptionHandle || null,
          onGoAway: options.onGoAway || null,
          onLevel: options.onLevel || null,
          onError: (err) => { if (!closed) options.onError?.(err); },
          onClose: () => { if (!closed) close(); },
        });
        await inner.ready;
        if (!closed && !readySettled) {
          readySettled = true;
          inner?.setMuted?.(muted);
          setState("ready");
          resolveReady(session);
        }
      } catch (err) {
        if (!closed && !["AbortError"].includes(err?.name)) {
          const mapped = ["NotAllowedError", "PermissionDeniedError"].includes(err?.name)
            ? new Error("Mikrofon iznini açıp yeniden dene.")
            : err;
          fail(mapped);
        }
      }
    })();

    return session;
  }

  const exported = {
    downsampleFloat32ToInt16,
    int16ToBase64,
    base64ToInt16,
    parseLiveServerMessage,
    createGeminiLiveSession,
    createSession
  };

  root.GitmappGeminiLive = exported;
  root.GitmappLiveVoice = { createSession };
  if (typeof module === "object" && module && module.exports) {
    module.exports = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
