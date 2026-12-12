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

    const audioChunks = [];
    const parts = Array.isArray(modelTurn?.parts) ? modelTurn.parts : [];
    for (const part of parts) {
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

    return {
      setupComplete: !!(msg.setupComplete || msg.setup_complete),
      goAway: !!(msg.goAway || msg.go_away),
      interimInputTranscript: typeof interimTr?.text === "string" ? interimTr.text : "",
      inputTranscript: typeof inTr?.text === "string" ? inTr.text : "",
      outputTranscript: typeof outTr?.text === "string" ? outTr.text : "",
      audioChunks,
      interrupted: !!(sc?.interrupted),
      turnComplete: !!(sc?.turnComplete || sc?.turn_complete),
      toolCalls
    };
  }

  function createGeminiLiveSession({
    wsUrl,
    audioContext = null,
    AudioContextCtor = null,
    WebSocketCtor = null,
    mediaDevices = null,
    onState = null,
    onInputTranscript = null,
    onOutputTranscript = null,
    onToolCall = null,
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
    if (ac && ac.state === "suspended" && typeof ac.resume === "function") {
      try { ac.resume().catch(() => { }); } catch { }
    }

    let ws = null;
    let stream = null;
    let micSource = null;
    let processor = null;
    let zeroGain = null;
    let muted = false;
    let closed = false;
    let setupReady = false;
    let openTimer = null;
    let nextPlayAt = 0;
    let activeTurn = 0;
    const activeSources = new Set();

    function setState(st) {
      if (!closed) {
        try { onState?.(st); } catch { }
      }
    }

    function clearOutputAudio() {
      nextPlayAt = ac ? ac.currentTime : 0;
      for (const src of activeSources) {
        try { src.stop(); } catch { }
        try { src.disconnect(); } catch { }
      }
      activeSources.clear();
    }

    function playPcmChunk(b64, sampleRate = 24000) {
      if (!ac || closed) return;
      if (ac.state === "suspended" && typeof ac.resume === "function") {
        ac.resume().catch(() => { });
      }
      const int16 = base64ToInt16(b64);
      if (!int16.length) return;
      const rate = Math.max(8000, Math.min(96000, Number(sampleRate) || 24000));
      const buf = ac.createBuffer(1, int16.length, rate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < int16.length; i++) ch[i] = int16[i] / 32768;

      const src = ac.createBufferSource();
      src.buffer = buf;
      src.connect(ac.destination);
      const now = ac.currentTime;
      const startAt = Math.max(now + 0.01, nextPlayAt);
      nextPlayAt = startAt + buf.duration;
      activeSources.add(src);
      setState("speaking");
      src.onended = () => {
        activeSources.delete(src);
        try { src.disconnect(); } catch { }
        if (!closed && activeSources.size === 0) {
          setState("ready");
        }
      };
      try {
        src.start(startAt);
      } catch {
        activeSources.delete(src);
      }
    }

    function close(reason = "") {
      if (closed) return;
      closed = true;
      setupReady = false;
      clearTimeout(openTimer);
      clearOutputAudio();
      try { processor?.disconnect(); } catch { }
      try { micSource?.disconnect(); } catch { }
      try { zeroGain?.disconnect(); } catch { }
      processor = null;
      micSource = null;
      zeroGain = null;
      if (stream) {
        try { stream.getTracks().forEach((t) => t.stop()); } catch { }
        stream = null;
      }
      if (ws) {
        try {
          if (ws.readyState === WS.OPEN || ws.readyState === WS.CONNECTING) ws.close();
        } catch { }
        ws = null;
      }
      if (ownsAudioCtx && ac && typeof ac.close === "function") {
        try { ac.close().catch(() => { }); } catch { }
      }
      try { onClose?.(reason); } catch { }
    }

    function startMicCapture() {
      if (closed || !setupReady || processor || !stream) return;
      if (ac && typeof ac.createMediaStreamSource === "function" && typeof ac.createScriptProcessor === "function") {
        try {
          if (ac.state === "suspended") ac.resume().catch(() => { });
          micSource = ac.createMediaStreamSource(stream);
          processor = ac.createScriptProcessor(4096, 1, 1);
          zeroGain = ac.createGain();
          zeroGain.gain.value = 0;
          processor.onaudioprocess = (ev) => {
            if (closed || !setupReady || muted || !ws || ws.readyState !== WS.OPEN) return;
            const input = ev.inputBuffer?.getChannelData?.(0);
            if (!input || !input.length) return;
            const int16 = downsampleFloat32ToInt16(input, ac.sampleRate || 48000, 16000);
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
          };
          micSource.connect(processor);
          processor.connect(zeroGain);
          zeroGain.connect(ac.destination);
        } catch { }
      }
    }

    async function handleToolCalls(calls) {
      if (!calls?.length || closed || !ws || ws.readyState !== WS.OPEN) return;
      const responses = [];
      for (const fc of calls) {
        if (closed) return;
        let result;
        try {
          result = await onToolCall?.({
            call_id: fc.id,
            name: fc.name,
            arguments: JSON.stringify(fc.args || {})
          });
        } catch (err) {
          result = { error: err?.message || "Araç çalıştırılamadı." };
        }
        responses.push({
          id: fc.id,
          name: fc.name,
          response: { result: result ?? { ok: true } }
        });
      }
      if (!closed && ws && ws.readyState === WS.OPEN) {
        try {
          ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
        } catch { }
      }
    }

    const readyPromise = (async () => {
      setState("connecting");
      try {
        stream = await md.getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      } catch (err) {
        const msg = ["NotAllowedError", "PermissionDeniedError"].includes(err?.name)
          ? "Tarayıcıdan mikrofon izni verip tekrar dene."
          : err?.name === "NotFoundError"
            ? "Mikrofon bulunamadı. Mikrofon bağla veya yaz."
            : "Mikrofon açılamadı.";
        close(msg);
        throw Object.assign(new Error(msg), { name: err?.name || "MicError" });
      }
      if (closed) return;

      ws = new WS(wsUrl);
      await new Promise((resolve, reject) => {
        let settled = false;
        openTimer = setTimeout(() => {
          if (!settled) {
            settled = true;
            const msg = "Gemini Live bağlantısı zamanında açılamadı.";
            close(msg);
            reject(new Error(msg));
          }
        }, 15000);

        ws.onopen = () => {
          if (closed) return;
          try {
            ws.send(JSON.stringify({ setup: {} }));
          } catch { }
        };

        ws.onerror = () => {
          const msg = "Gemini Live ses bağlantısı kurulamadı.";
          if (!settled) {
            settled = true;
            clearTimeout(openTimer);
            close(msg);
            reject(new Error(msg));
          } else if (!closed) {
            onError?.(msg);
            close(msg);
          }
        };

        ws.onclose = () => {
          if (!settled) {
            settled = true;
            clearTimeout(openTimer);
            const msg = "Gemini Live bağlantısı kapandı.";
            close(msg);
            reject(new Error(msg));
          } else if (!closed) {
            close("Ses bağlantısı kapandı.");
          }
        };

        ws.onmessage = async (event) => {
          if (closed) return;
          let payload = event?.data;
          if (typeof Blob !== "undefined" && payload instanceof Blob) {
            try { payload = await payload.text(); } catch { return; }
          }
          const parsed = parseLiveServerMessage(payload);
          if (!parsed) return;
          if (parsed.goAway) {
            close("Ses oturumu süresi doldu. Yeniden bağlanabilirsin.");
            return;
          }
          if (parsed.setupComplete) {
            setupReady = true;
            if (!settled) {
              settled = true;
              clearTimeout(openTimer);
              setState("ready");
              startMicCapture();
              resolve();
            } else if (activeSources.size === 0) {
              setState("ready");
            }
          }
          if (parsed.interrupted) {
            clearOutputAudio();
            activeTurn += 1;
            setState("listening");
          }
          if (parsed.interimInputTranscript) {
            try { onInputTranscript?.(parsed.interimInputTranscript, activeTurn, true); } catch { }
          }
          if (parsed.inputTranscript) {
            try { onInputTranscript?.(parsed.inputTranscript, activeTurn, false); } catch { }
          }
          if (parsed.outputTranscript) {
            try { onOutputTranscript?.(parsed.outputTranscript, activeTurn); } catch { }
          }
          for (const chunk of parsed.audioChunks) {
            playPcmChunk(chunk.data, chunk.rate);
          }
          if (parsed.toolCalls.length) {
            void handleToolCalls(parsed.toolCalls);
          }
          if (parsed.turnComplete) {
            activeTurn += 1;
            if (activeSources.size === 0) setState("ready");
          }
        };
      });
    })();

    return {
      ready: readyPromise,
      sendText(text) {
        const clean = String(text || "").trim();
        if (!clean || closed || !ws || ws.readyState !== WS.OPEN) return false;
        try {
          ws.send(JSON.stringify({
            clientContent: {
              turns: [{ role: "user", parts: [{ text: clean }] }],
              turnComplete: true
            }
          }));
          return true;
        } catch {
          return false;
        }
      },
      setMuted(next) {
        muted = !!next;
        if (stream) {
          stream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
        }
        return muted;
      },
      isMuted: () => muted,
      getStream: () => stream,
      close
    };
  }

  const exported = {
    downsampleFloat32ToInt16,
    int16ToBase64,
    base64ToInt16,
    parseLiveServerMessage,
    createGeminiLiveSession
  };

  root.GitmappGeminiLive = exported;
  if (typeof module === "object" && module && module.exports) {
    module.exports = exported;
  }
})(typeof window !== "undefined" ? window : globalThis);
