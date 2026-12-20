// Gitmapp v9.53.0 — Tarayıcı ↔ Google Gemini 4 Live (`gemini-4-live`) WebSocket PCM istemcisi.
// Mikrofon 16 kHz 16-bit LE mono PCM olarak gönderilir; yanıt sesi 24 kHz PCM olarak çalınır.
// Söz kesilince (`interrupted`) çalma kuyruğu anında temizlenir. Asıl API anahtarı tarayıcıda tutulmaz.
(function () {
  "use strict";

  const GEMINI_LIVE_WS_ENDPOINT =
    "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
  const TARGET_INPUT_RATE = 16000;
  const OUTPUT_SAMPLE_RATE = 24000;
  const INPUT_CHUNK_SAMPLES = 640; // 40 ms @ 16 kHz
  const captureInstalled = typeof WeakSet === "function" ? new WeakSet() : null;

  const WORKLET_CODE = [
    "class OtiPcmCapture extends AudioWorkletProcessor {",
    "  process(inputs) {",
    "    const input = inputs[0] && inputs[0][0];",
    "    if (input && input.length) this.port.postMessage(new Float32Array(input));",
    "    return true;",
    "  }",
    "}",
    'registerProcessor("oti-pcm-capture", OtiPcmCapture);',
  ].join("\n");

  function downsampleToPcm16(input, fromRate, toRate) {
    const rate = toRate || TARGET_INPUT_RATE;
    if (!input || !input.length || fromRate <= 0 || rate <= 0) return new Int16Array(0);
    if (Math.abs(fromRate - rate) < 1) {
      const out = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const s = Math.max(-1, Math.min(1, input[i]));
        out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      return out;
    }
    const ratio = fromRate / rate;
    const outLength = Math.max(1, Math.floor(input.length / ratio));
    const out = new Int16Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        sum += input[j];
        count++;
      }
      const sample = count > 0 ? sum / count : input[Math.min(start, input.length - 1)];
      const clamped = Math.max(-1, Math.min(1, sample));
      out[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    }
    return out;
  }

  function pcm16ToFloat32(pcm) {
    const out = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
      const s = pcm[i];
      out[i] = s < 0 ? s / 0x8000 : s / 0x7fff;
    }
    return out;
  }

  function int16ToBase64(pcm) {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function base64ToInt16(b64) {
    const binary = atob(String(b64 || ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const evenLen = bytes.length - (bytes.length % 2);
    return new Int16Array(bytes.buffer, bytes.byteOffset, evenLen / 2);
  }

  function rmsLevel(samples) {
    if (!samples || !samples.length) return 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
    return Math.min(1, Math.sqrt(sum / samples.length) * 3.2);
  }

  async function connect(opts) {
    const o = opts || {};
    const onState = typeof o.onState === "function" ? o.onState : function () {};
    const onEvent = typeof o.onEvent === "function" ? o.onEvent : function () {};
    const onLevel = typeof o.onLevel === "function" ? o.onLevel : function () {};
    const token = String(o.token || "").trim();
    if (!token) throw new Error("Gemini Live oturum anahtarı eksik.");

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function" || !AudioCtx || typeof WebSocket !== "function") {
      throw new Error("Tarayıcı canlı ses akışını desteklemiyor.");
    }

    let closed = false;
    let muted = !!o.muted;
    let setupDone = false;
    let isPlaying = false;
    let nextPlayTime = 0;
    let workletNode = null;
    let scriptNode = null;
    let silentGain = null;
    let micSrc = null;
    let workletUrl = "";
    let ws = null;
    let setupTimer = null;
    let stream = null;
    let ctx = null;
    let pendingPcm = [];
    let pendingSamples = 0;
    const playingSources = new Set();

    const checkAlive = () => {
      if (closed || o.signal?.aborted) {
        const err = new Error("Görüşme kapatıldı.");
        err.name = "AbortError";
        throw err;
      }
    };

    const stopPlaybackQueue = () => {
      for (const src of playingSources) {
        try { src.stop(); } catch {}
        try { src.disconnect(); } catch {}
      }
      playingSources.clear();
      nextPlayTime = 0;
      if (isPlaying) {
        isPlaying = false;
        onEvent({ type: "audio_stopped" });
      }
    };

    const cleanup = (emitClosed) => {
      if (closed) return;
      closed = true;
      if (setupTimer) { clearTimeout(setupTimer); setupTimer = null; }
      stopPlaybackQueue();
      if (workletNode) {
        try { workletNode.port.onmessage = null; workletNode.disconnect(); } catch {}
        workletNode = null;
      }
      if (scriptNode) {
        try { scriptNode.onaudioprocess = null; scriptNode.disconnect(); } catch {}
        scriptNode = null;
      }
      if (silentGain) { try { silentGain.disconnect(); } catch {} silentGain = null; }
      if (micSrc) { try { micSrc.disconnect(); } catch {} micSrc = null; }
      if (stream) {
        for (const t of stream.getTracks()) { try { t.stop(); } catch {} }
        stream = null;
      }
      if (workletUrl) {
        try { URL.revokeObjectURL(workletUrl); } catch {}
        workletUrl = "";
      }
      if (ws) {
        const sock = ws;
        ws = null;
        try { sock.onopen = null; sock.onmessage = null; sock.onerror = null; sock.onclose = null; } catch {}
        try { if (sock.readyState === WebSocket.OPEN || sock.readyState === WebSocket.CONNECTING) sock.close(1000, "closed"); } catch {}
      }
      if (ctx) {
        const ac = ctx;
        ctx = null;
        try { ac.close().catch(() => {}); } catch {}
      }
      onLevel(0);
      if (emitClosed) {
        onState("closed");
        onEvent({ type: "closed" });
      }
    };

    const sendRaw = (obj) => {
      if (closed || !ws || ws.readyState !== WebSocket.OPEN) return false;
      try { ws.send(JSON.stringify(obj)); return true; } catch { return false; }
    };

    const ensureAudio = () => {
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    };

    const flushInputChunks = () => {
      if (!setupDone || muted || closed || pendingSamples < INPUT_CHUNK_SAMPLES) return;
      const merged = new Int16Array(pendingSamples);
      let off = 0;
      for (const arr of pendingPcm) { merged.set(arr, off); off += arr.length; }
      pendingPcm = [];
      pendingSamples = 0;
      for (let i = 0; i + INPUT_CHUNK_SAMPLES <= merged.length; i += INPUT_CHUNK_SAMPLES) {
        const slice = merged.subarray(i, i + INPUT_CHUNK_SAMPLES);
        sendRaw({
          realtimeInput: {
            audio: {
              mimeType: "audio/pcm;rate=16000",
              data: int16ToBase64(slice),
            },
          },
        });
      }
      const rem = merged.length % INPUT_CHUNK_SAMPLES;
      if (rem > 0) {
        const tail = merged.slice(merged.length - rem);
        pendingPcm.push(tail);
        pendingSamples = tail.length;
      }
    };

    const pushFloatAudio = (samples) => {
      if (closed || !ctx || muted) return;
      const lvl = rmsLevel(samples);
      if (!isPlaying) onLevel(lvl);
      const pcm = downsampleToPcm16(samples, ctx.sampleRate, TARGET_INPUT_RATE);
      if (!pcm.length) return;
      pendingPcm.push(pcm);
      pendingSamples += pcm.length;
      flushInputChunks();
    };

    const playPcmChunk = (b64) => {
      if (closed || !ctx || !b64) return;
      const pcm = base64ToInt16(b64);
      if (!pcm.length) return;
      const floats = pcm16ToFloat32(pcm);
      const buf = ctx.createBuffer(1, floats.length, OUTPUT_SAMPLE_RATE);
      buf.getChannelData(0).set(floats);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      const now = ctx.currentTime;
      const startAt = Math.max(now + 0.015, nextPlayTime);
      nextPlayTime = startAt + buf.duration;
      playingSources.add(src);
      if (!isPlaying) {
        isPlaying = true;
        onEvent({ type: "audio_started" });
      }
      onLevel(Math.max(0.25, rmsLevel(floats)));
      src.onended = () => {
        playingSources.delete(src);
        try { src.disconnect(); } catch {}
        if (!playingSources.size && isPlaying && !closed) {
          isPlaying = false;
          nextPlayTime = 0;
          onLevel(0);
          onEvent({ type: "audio_stopped" });
        }
      };
      ensureAudio();
      src.start(startAt);
    };

    onState("connecting");
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      checkAlive();
      ctx = new AudioCtx();
      micSrc = ctx.createMediaStreamSource(stream);

      let workletAttached = false;
      if (ctx.audioWorklet && typeof Blob === "function" && typeof URL.createObjectURL === "function") {
        try {
          if (!captureInstalled || !captureInstalled.has(ctx)) {
            workletUrl = URL.createObjectURL(new Blob([WORKLET_CODE], { type: "application/javascript" }));
            await ctx.audioWorklet.addModule(workletUrl);
            if (captureInstalled) captureInstalled.add(ctx);
          }
          checkAlive();
          if (typeof window.AudioWorkletNode === "function") {
            workletNode = new window.AudioWorkletNode(ctx, "oti-pcm-capture");
            workletNode.port.onmessage = (ev) => {
              if (ev.data instanceof Float32Array) pushFloatAudio(ev.data);
            };
            micSrc.connect(workletNode);
            silentGain = ctx.createGain();
            silentGain.gain.value = 0;
            workletNode.connect(silentGain);
            silentGain.connect(ctx.destination);
            workletAttached = true;
          }
        } catch {
          workletAttached = false;
        }
      }
      if (!workletAttached && typeof ctx.createScriptProcessor === "function") {
        scriptNode = ctx.createScriptProcessor(4096, 1, 1);
        silentGain = ctx.createGain();
        silentGain.gain.value = 0;
        scriptNode.onaudioprocess = (ev) => {
          const ch = ev.inputBuffer && ev.inputBuffer.getChannelData(0);
          if (ch) pushFloatAudio(ch);
        };
        micSrc.connect(scriptNode);
        scriptNode.connect(silentGain);
        silentGain.connect(ctx.destination);
      }
      if (!workletNode && !scriptNode) {
        throw new Error("Mikrofon sesi bu tarayıcıda işlenemiyor.");
      }

      const cleanModel = String(o.model || "gemini-4-live").trim().replace(/^models\//i, "");
      const endpoint = String(o.wsEndpoint || GEMINI_LIVE_WS_ENDPOINT).trim();
      ws = new WebSocket(endpoint + "?access_token=" + encodeURIComponent(token));

      const handleRawMessage = (rawText) => {
        if (closed || !rawText) return;
        let msg;
        try { msg = JSON.parse(rawText); } catch { return; }

        if (Object.prototype.hasOwnProperty.call(msg, "setupComplete") && !setupDone) {
          setupDone = true;
          if (setupTimer) { clearTimeout(setupTimer); setupTimer = null; }
          ensureAudio();
          onState("connected");
          onEvent({ type: "setup_complete" });
          return;
        }

        if (msg.goAway && typeof msg.goAway === "object") {
          onEvent({ type: "go_away", timeLeft: typeof msg.goAway.timeLeft === "string" ? msg.goAway.timeLeft : undefined });
        }

        if (msg.sessionResumptionUpdate && typeof msg.sessionResumptionUpdate === "object") {
          const sr = msg.sessionResumptionUpdate;
          if (typeof sr.newHandle === "string" && sr.newHandle) {
            onEvent({ type: "session_resumption", handle: sr.newHandle, resumable: sr.resumable === true });
          }
        }

        if (msg.toolCallCancellation && Array.isArray(msg.toolCallCancellation.ids)) {
          onEvent({
            type: "tool_call_cancelled",
            ids: msg.toolCallCancellation.ids.filter((id) => typeof id === "string"),
          });
        }

        if (msg.toolCall && Array.isArray(msg.toolCall.functionCalls)) {
          const calls = msg.toolCall.functionCalls
            .filter((c) => c && typeof c === "object" && typeof c.name === "string")
            .map((c) => ({
              id: typeof c.id === "string" && c.id ? c.id : c.name + "-" + Date.now(),
              name: c.name,
              args: c.args && typeof c.args === "object" && !Array.isArray(c.args) ? c.args : {},
            }));
          if (calls.length) onEvent({ type: "tool_call", calls });
        }

        const sc = msg.serverContent;
        if (!sc || typeof sc !== "object") return;

        if (typeof sc.interactionStatus === "string") {
          onEvent({ type: "interaction_status", status: sc.interactionStatus });
        }
        if (sc.interrupted === true) {
          stopPlaybackQueue();
          onEvent({ type: "interrupted" });
        }
        if (sc.inputTranscription && typeof sc.inputTranscription.text === "string" && sc.inputTranscription.text) {
          onEvent({ type: "input_transcript", text: sc.inputTranscription.text, final: sc.inputTranscription.finished !== false });
        }
        if (sc.outputTranscription && typeof sc.outputTranscription.text === "string" && sc.outputTranscription.text) {
          onEvent({ type: "output_transcript", text: sc.outputTranscription.text });
        }
        if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
          for (const part of sc.modelTurn.parts) {
            if (part?.inlineData?.data && String(part.inlineData.mimeType || "").startsWith("audio/")) {
              playPcmChunk(part.inlineData.data);
            }
          }
        }
        if (sc.turnComplete === true) {
          onEvent({ type: "turn_complete" });
        }
      };

      await new Promise((resolve, reject) => {
        const onAbort = () => reject(Object.assign(new Error("Görüşme kapatıldı."), { name: "AbortError" }));
        if (o.signal) {
          if (o.signal.aborted) { onAbort(); return; }
          o.signal.addEventListener("abort", onAbort, { once: true });
        }
        setupTimer = setTimeout(() => {
          if (!setupDone) reject(new Error("Sesli bağlantı zaman aşımına uğradı. Tekrar dene."));
        }, 15_000);

        ws.onopen = () => {
          if (closed) return;
          sendRaw({ setup: { model: "models/" + cleanModel } });
        };
        ws.onmessage = async (ev) => {
          if (closed) return;
          try {
            const raw = typeof ev.data === "string"
              ? ev.data
              : (ev.data && typeof ev.data.text === "function" ? await ev.data.text() : "");
            const wasReady = setupDone;
            handleRawMessage(raw);
            if (!wasReady && setupDone) {
              o.signal?.removeEventListener("abort", onAbort);
              resolve();
            }
          } catch {}
        };
        ws.onerror = () => {
          if (!setupDone) {
            o.signal?.removeEventListener("abort", onAbort);
            reject(new Error("Ses bağlantısı kurulamadı."));
          } else {
            onEvent({ type: "error", message: "Ses bağlantısında sorun oluştu." });
          }
        };
        ws.onclose = (ev) => {
          if (!setupDone) {
            o.signal?.removeEventListener("abort", onAbort);
            reject(new Error(ev?.reason || "Ses bağlantısı kapandı (" + (ev?.code || 0) + ")."));
          } else {
            cleanup(true);
          }
        };
      });
    } catch (err) {
      cleanup(false);
      throw err;
    }

    return {
      sendContext(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean) return false;
        return sendRaw({
          clientContent: {
            turns: [{ role: "user", parts: [{ text: clean }] }],
            turnComplete: false,
          },
        });
      },
      announce(text) {
        const clean = String(text || "").trim().slice(0, 2000);
        if (!clean) return false;
        return sendRaw({ realtimeInput: { text: clean } });
      },
      sendToolResponse(responses) {
        if (!Array.isArray(responses) || !responses.length) return false;
        return sendRaw({
          toolResponse: {
            functionResponses: responses.map((r) => ({
              id: r.id,
              name: r.name,
              response: r.response && typeof r.response === "object" && !Array.isArray(r.response)
                ? r.response
                : { result: r.response },
            })),
          },
        });
      },
      setMuted(next) {
        muted = !!next;
        if (muted) {
          pendingPcm = [];
          pendingSamples = 0;
          sendRaw({ realtimeInput: { audioStreamEnd: true } });
        }
        if (stream) {
          for (const t of stream.getAudioTracks()) t.enabled = !muted;
        }
      },
      async resumeAudio() {
        if (!ctx) return false;
        try { await ctx.resume(); return ctx.state === "running"; } catch { return false; }
      },
      flushTranscripts() {
        onEvent({ type: "flush" });
      },
      close() {
        cleanup(true);
      },
    };
  }

  window.GitmappGeminiLive = {
    GEMINI_LIVE_WS_ENDPOINT,
    downsampleToPcm16,
    pcm16ToFloat32,
    int16ToBase64,
    base64ToInt16,
    connect,
  };
})();
