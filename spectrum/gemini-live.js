(function (root) {
  "use strict";

  const INPUT_RATE = 16000;
  const OUTPUT_RATE = 24000;
  const CHUNK_SAMPLES = 1600; // 100 ms at 16 kHz mono
  const WORKLET_CODE = [
    "class GmPcmCapture extends AudioWorkletProcessor {",
    "  process(inputs) {",
    "    const input = inputs && inputs[0] && inputs[0][0];",
    "    if (input && input.length) this.port.postMessage(input.slice());",
    "    return true;",
    "  }",
    "}",
    "registerProcessor('gm-pcm-capture', GmPcmCapture);"
  ].join("\n");

  function validWsUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return false;
    return raw.startsWith("wss://generativelanguage.googleapis.com/") ||
      /^ws:\/\/(?:127\.0\.0\.1|localhost):\d+(?:\/|$)/.test(raw);
  }

  function bytesToBase64(bytes) {
    if (typeof root.btoa === "function") {
      let binary = "";
      const step = 0x8000;
      for (let i = 0; i < bytes.length; i += step) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      }
      return root.btoa(binary);
    }
    if (typeof Buffer !== "undefined") return Buffer.from(bytes).toString("base64");
    throw new Error("Base64 kodlama desteklenmiyor.");
  }

  function base64ToBytes(b64) {
    if (typeof root.atob === "function") {
      const binary = root.atob(b64);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
      return out;
    }
    if (typeof Buffer !== "undefined") {
      const buf = Buffer.from(b64, "base64");
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    return new Uint8Array(0);
  }

  function resampleFloat32(input, sourceRate, targetRate) {
    if (!input || !input.length) return new Float32Array(0);
    if (!sourceRate || sourceRate === targetRate) return input;
    const ratio = sourceRate / targetRate;
    const outLength = Math.max(1, Math.round(input.length / ratio));
    const output = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const pos = i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const a = input[idx] || 0;
      const b = input[Math.min(idx + 1, input.length - 1)] || a;
      output[i] = a + (b - a) * frac;
    }
    return output;
  }

  function pcm16BytesFromFloat32(samples) {
    const out = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i] || 0));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return new Uint8Array(out.buffer);
  }

  function float32FromPcm16Bytes(bytes) {
    const usable = bytes.byteLength - (bytes.byteLength % 2);
    if (usable <= 0) return new Float32Array(0);
    const view = new DataView(bytes.buffer, bytes.byteOffset, usable);
    const out = new Float32Array(usable / 2);
    for (let i = 0; i < out.length; i++) {
      out[i] = view.getInt16(i * 2, true) / 0x8000;
    }
    return out;
  }

  function parseSampleRate(mimeType, fallback) {
    const match = String(mimeType || "").match(/rate=(\d+)/i);
    const parsed = match ? Number(match[1]) : 0;
    return parsed >= 8000 && parsed <= 96000 ? parsed : fallback;
  }

  function providerError(message, code = "voice_provider_unavailable", status = 502) {
    return Object.assign(new Error(message), { code, status, scope: "provider", retryable: true });
  }

  function createSession(options = {}) {
    const AudioCtx = root.AudioContext || root.webkitAudioContext;
    const WS = root.WebSocket;
    const abort = new AbortController();
    const calls = new Set();
    const cancelledCalls = new Set();
    const saved = new Set();
    const activeSources = new Set();
    const pendingToolTasks = new Set();

    let closed = false;
    let opened = false;
    let ws = null;
    let stream = null;
    let inputCtx = null;
    let outputCtx = null;
    let gainNode = null;
    let micSource = null;
    let captureNode = null;
    let workletUrl = "";
    let model = "";
    let muted = !!options.muted;
    let outputMuted = !!options.outputMuted;
    let listening = false;
    let nextPlayTime = 0;
    let pcmBuffer = new Float32Array(0);
    let inputId = "";
    let inputText = "";
    let outputId = "";
    let outputText = "";
    let turnSeq = 0;
    let messageChain = Promise.resolve();

    let resolveReady, rejectReady;
    const ready = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    ready.catch(() => {});

    const nextId = prefix => {
      turnSeq += 1;
      const suffix = typeof root.crypto?.randomUUID === "function"
        ? root.crypto.randomUUID()
        : (Date.now().toString(36) + "-" + turnSeq);
      return prefix + "-" + suffix;
    };

    const emitState = value => {
      if (!closed) options.onState?.(value);
    };

    const emitLevel = level => {
      if (!closed) options.onLevel?.(level);
    };

    const sendRaw = payload => {
      if (closed || !ws || ws.readyState !== 1) return false;
      try {
        ws.send(JSON.stringify(payload));
        return true;
      } catch {
        return false;
      }
    };

    const finalizeInput = () => {
      const clean = String(inputText || "").trim().slice(0, 4000);
      const id = inputId;
      inputText = "";
      inputId = "";
      if (!clean || !id) return;
      const key = "user:" + id;
      if (saved.has(key)) return;
      saved.add(key);
      options.onInputTranscriptFinal?.(clean, id);
    };

    const finalizeOutput = () => {
      const clean = String(outputText || "").trim().slice(0, 4000);
      const id = outputId;
      outputText = "";
      outputId = "";
      if (!clean || !id) return;
      const key = "assistant:" + id;
      if (saved.has(key)) return;
      saved.add(key);
      options.onOutputTranscriptFinal?.(clean, id);
    };

    const flushTranscripts = () => {
      finalizeInput();
      finalizeOutput();
    };

    const clearPlayback = () => {
      for (const source of activeSources) {
        try { source.onended = null; source.stop(); } catch { }
        try { source.disconnect(); } catch { }
      }
      activeSources.clear();
      nextPlayTime = 0;
    };

    const finish = error => {
      if (closed) return;
      flushTranscripts();
      closed = true;
      clearTimeout(deadline);
      abort.abort();
      clearPlayback();
      if (captureNode) {
        try {
          if (captureNode.port) captureNode.port.onmessage = null;
          captureNode.onaudioprocess = null;
          captureNode.disconnect();
        } catch { }
        captureNode = null;
      }
      if (micSource) {
        try { micSource.disconnect(); } catch { }
        micSource = null;
      }
      if (workletUrl && typeof root.URL?.revokeObjectURL === "function") {
        try { root.URL.revokeObjectURL(workletUrl); } catch { }
        workletUrl = "";
      }
      if (inputCtx) {
        try { inputCtx.close?.(); } catch { }
        inputCtx = null;
      }
      if (outputCtx) {
        try { outputCtx.close?.(); } catch { }
        outputCtx = null;
        gainNode = null;
      }
      if (ws) {
        ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
        try { ws.close(); } catch { }
        ws = null;
      }
      for (const track of stream?.getTracks?.() || []) {
        track.onended = null;
        try { track.stop(); } catch { }
      }
      stream = null;
      emitLevel(0);
      if (!opened) {
        rejectReady(error || Object.assign(new Error("Ses bağlantısı iptal edildi."), { name: "AbortError" }));
      }
      if (error) options.onError?.(error);
      options.onClose?.(error || null);
    };

    const fail = err => finish(err && typeof err === "object" && "message" in err ? err : providerError(String(err || "Ses bağlantısı açılamadı.")));

    const deadline = setTimeout(() => {
      fail(providerError("Gemini ses bağlantısı zamanında kurulamadı. Bağlantını kontrol edip yeniden dene.", "voice_provider_timeout", 504));
    }, 25000);

    const handlePcmFrame = floatSamples => {
      if (closed || !opened || muted || !floatSamples || !floatSamples.length) return;
      let sum = 0;
      for (let i = 0; i < floatSamples.length; i++) sum += floatSamples[i] * floatSamples[i];
      const rms = Math.sqrt(sum / floatSamples.length);
      emitLevel(Math.min(1, rms * 3.5));

      const sourceRate = inputCtx?.sampleRate || INPUT_RATE;
      const resampled = resampleFloat32(floatSamples, sourceRate, INPUT_RATE);
      const merged = new Float32Array(pcmBuffer.length + resampled.length);
      merged.set(pcmBuffer, 0);
      merged.set(resampled, pcmBuffer.length);
      let offset = 0;
      while (merged.length - offset >= CHUNK_SAMPLES) {
        const chunk = merged.subarray(offset, offset + CHUNK_SAMPLES);
        offset += CHUNK_SAMPLES;
        const bytes = pcm16BytesFromFloat32(chunk);
        sendRaw({
          realtimeInput: {
            audio: {
              mimeType: "audio/pcm;rate=16000",
              data: bytesToBase64(bytes)
            }
          }
        });
      }
      pcmBuffer = merged.slice(offset);
    };

    const startMicCapture = async () => {
      if (closed || !AudioCtx || !stream) return;
      try {
        inputCtx = new AudioCtx({ sampleRate: INPUT_RATE });
      } catch {
        inputCtx = new AudioCtx();
      }
      if (inputCtx.state === "suspended") {
        inputCtx.resume?.().catch?.(() => {});
      }
      micSource = inputCtx.createMediaStreamSource(stream);
      let usedWorklet = false;
      if (inputCtx.audioWorklet?.addModule && typeof root.AudioWorkletNode === "function" &&
          typeof root.Blob === "function" && typeof root.URL?.createObjectURL === "function") {
        try {
          const blob = new root.Blob([WORKLET_CODE], { type: "application/javascript" });
          workletUrl = root.URL.createObjectURL(blob);
          await inputCtx.audioWorklet.addModule(workletUrl);
          if (closed) return;
          const node = new root.AudioWorkletNode(inputCtx, "gm-pcm-capture");
          node.port.onmessage = event => handlePcmFrame(event.data);
          micSource.connect(node);
          node.connect(inputCtx.destination);
          captureNode = node;
          usedWorklet = true;
        } catch {
          usedWorklet = false;
        }
      }
      if (!usedWorklet && typeof inputCtx.createScriptProcessor === "function") {
        const proc = inputCtx.createScriptProcessor(2048, 1, 1);
        proc.onaudioprocess = event => {
          const data = event.inputBuffer?.getChannelData?.(0);
          if (data) handlePcmFrame(data);
        };
        micSource.connect(proc);
        proc.connect(inputCtx.destination);
        captureNode = proc;
      }
    };

    const ensureOutputContext = () => {
      if (outputCtx) return outputCtx;
      if (!AudioCtx) return null;
      try {
        outputCtx = new AudioCtx({ sampleRate: OUTPUT_RATE });
      } catch {
        outputCtx = new AudioCtx();
      }
      gainNode = outputCtx.createGain();
      gainNode.gain.value = outputMuted ? 0 : 1;
      gainNode.connect(outputCtx.destination);
      return outputCtx;
    };

    const playPcmChunk = (b64, mimeType) => {
      const ctx = ensureOutputContext();
      if (!ctx || !gainNode || closed) return;
      const bytes = base64ToBytes(b64);
      const samples = float32FromPcm16Bytes(bytes);
      if (!samples.length) return;
      const rate = parseSampleRate(mimeType, OUTPUT_RATE);
      if (ctx.state === "suspended") {
        ctx.resume?.().catch?.(() => {
          if (!closed) options.onPlaybackBlocked?.();
        });
      }
      const buffer = ctx.createBuffer(1, samples.length, rate);
      if (typeof buffer.copyToChannel === "function") buffer.copyToChannel(samples, 0);
      else buffer.getChannelData(0).set(samples);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gainNode);
      const startAt = Math.max(ctx.currentTime || 0, nextPlayTime);
      nextPlayTime = startAt + buffer.duration;
      activeSources.add(source);
      emitState("speaking");
      source.onended = () => {
        activeSources.delete(source);
        try { source.disconnect(); } catch { }
        if (!closed && activeSources.size === 0) {
          emitState(listening ? "listening" : "ready");
        }
      };
      source.start(startAt);
    };

    const injectHistory = () => {
      const history = typeof options.history === "function" ? options.history() : options.history;
      if (!Array.isArray(history) || !history.length) return;
      const turns = history
        .filter(item => ["user", "assistant", "model"].includes(item?.role))
        .slice(-20)
        .map(item => ({
          role: item.role === "user" ? "user" : "model",
          parts: [{ text: String(item.content ?? item.text ?? "").trim().slice(0, 4000) }]
        }))
        .filter(turn => turn.parts[0].text.length > 0);
      if (turns.length) {
        sendRaw({ clientContent: { turns, turnComplete: false } });
      }
    };

    const handleToolCalls = async functionCalls => {
      for (const call of functionCalls) {
        if (closed) return;
        const callId = String(call?.id || "");
        const name = String(call?.name || "");
        if (!callId || !name || calls.has(callId) || cancelledCalls.has(callId)) continue;
        calls.add(callId);
        const args = call.args && typeof call.args === "object" && !Array.isArray(call.args) ? call.args : {};
        let result;
        try {
          result = options.onToolCall
            ? await options.onToolCall({ call_id: callId, name, arguments: JSON.stringify(args), args })
            : { error: "Araç isteği bu oturumda kullanılamıyor." };
        } catch {
          result = { error: "İşlem tamamlanamadı. İzinlerini ve ekrandaki durumu kontrol et." };
        }
        if (closed || cancelledCalls.has(callId)) continue;
        const responseObj = result && typeof result === "object" && !Array.isArray(result)
          ? result
          : { result: result ?? null };
        sendRaw({
          toolResponse: {
            functionResponses: [{ id: callId, name, response: responseObj }]
          }
        });
      }
    };

    const decodeFrame = async data => {
      if (typeof data === "string") return data;
      if (typeof root.Blob !== "undefined" && data instanceof root.Blob) return await data.text();
      if (data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
        if (typeof root.TextDecoder === "function") return new root.TextDecoder().decode(data);
        if (typeof Buffer !== "undefined") {
          return data instanceof ArrayBuffer
            ? Buffer.from(data).toString("utf8")
            : Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("utf8");
        }
      }
      return "";
    };

    const processMessage = async data => {
      if (closed) return;
      const raw = await decodeFrame(data);
      if (closed || !raw) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }

      if (msg.error) {
        fail(providerError("Gemini ses isteği tamamlanamadı. Yeniden deneyebilirsin.", "voice_provider_unavailable"));
        return;
      }

      if (msg.setupComplete !== undefined) {
        if (!opened) {
          opened = true;
          clearTimeout(deadline);
          injectHistory();
          ensureOutputContext();
          await startMicCapture();
          if (closed) return;
          session.setMuted(muted);
          emitState("ready");
          resolveReady(session);
        }
        return;
      }

      if (msg.sessionResumptionUpdate?.newHandle) {
        options.onResumptionHandle?.(String(msg.sessionResumptionUpdate.newHandle));
      }

      if (msg.goAway) {
        options.onGoAway?.(msg.goAway.timeLeft);
      }

      if (Array.isArray(msg.toolCallCancellation?.ids)) {
        for (const id of msg.toolCallCancellation.ids) {
          if (id) cancelledCalls.add(String(id));
        }
      }

      if (Array.isArray(msg.toolCall?.functionCalls) && msg.toolCall.functionCalls.length) {
        const task = handleToolCalls(msg.toolCall.functionCalls);
        pendingToolTasks.add(task);
        task.finally(() => pendingToolTasks.delete(task));
      }

      const content = msg.serverContent;
      if (!content) return;

      if (content.inputTranscription?.text) {
        listening = true;
        if (!inputId) inputId = nextId("gm-in");
        inputText = (inputText + content.inputTranscription.text).slice(0, 4000);
        emitState("listening");
        options.onInputTranscript?.(inputText, inputId);
      }

      if (content.modelTurn?.parts && Array.isArray(content.modelTurn.parts)) {
        if (inputText) {
          listening = false;
          finalizeInput();
        }
        for (const part of content.modelTurn.parts) {
          if (part?.inlineData?.data) {
            playPcmChunk(part.inlineData.data, part.inlineData.mimeType);
          }
        }
      }

      if (content.outputTranscription?.text) {
        if (inputText) {
          listening = false;
          finalizeInput();
        }
        if (!outputId) outputId = nextId("gm-out");
        outputText = (outputText + content.outputTranscription.text).slice(0, 4000);
        options.onOutputTranscript?.(outputText, outputId);
      }

      if (content.interrupted === true) {
        clearPlayback();
        finalizeOutput();
        emitState(listening ? "listening" : "ready");
      }

      if (content.turnComplete === true) {
        listening = false;
        finalizeInput();
        finalizeOutput();
        if (activeSources.size === 0) emitState("ready");
      }
    };

    const session = {
      ready,
      get active() { return !closed; },
      get model() { return model; },
      close() { finish(); },
      flushTranscripts,
      setMuted(value) {
        const next = !!value;
        const wasMuted = muted;
        muted = next;
        for (const track of stream?.getAudioTracks?.() || []) {
          track.enabled = opened && !muted && !closed;
        }
        if (next) {
          emitLevel(0);
          if (opened && !wasMuted && !closed) {
            sendRaw({ realtimeInput: { audioStreamEnd: true } });
          }
        }
      },
      setOutputMuted(value) {
        outputMuted = !!value;
        if (gainNode?.gain) gainNode.gain.value = outputMuted ? 0 : 1;
      },
      async resumeAudio() {
        if (closed) return false;
        try {
          const ctx = ensureOutputContext();
          if (!ctx) return false;
          await ctx.resume?.();
          return !closed && ctx.state !== "suspended";
        } catch {
          return false;
        }
      },
      sendText(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean || !opened) return false;
        return sendRaw({ realtimeInput: { text: clean } });
      },
      sendContext(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean || !opened) return false;
        return sendRaw({ clientContent: { turns: [{ role: "user", parts: [{ text: clean }] }], turnComplete: false } });
      },
      greet(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean || !opened) return false;
        return sendRaw({ clientContent: { turns: [{ role: "user", parts: [{ text: clean }] }], turnComplete: true } });
      },
      announce(text) {
        const clean = String(text || "").trim().slice(0, 4000);
        if (!clean || !opened) return false;
        return sendRaw({ realtimeInput: { text: clean } });
      }
    };

    async function connect() {
      await Promise.resolve();
      if (closed) return;
      emitState("connecting");
      try {
        if (!root.navigator?.mediaDevices?.getUserMedia || typeof WS !== "function" || !AudioCtx) {
          throw new Error("Bu cihazda Gemini canlı ses bağlantısı desteklenmiyor. Yazarak devam edebilirsin.");
        }
        stream = await root.navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
        });
        if (closed) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        for (const track of stream.getAudioTracks()) {
          track.enabled = false;
          track.onended = () => fail(Object.assign(new Error("Mikrofon bağlantısı kesildi. Yeniden bağlayıp görüşmeyi başlat."), { name: "MicrophoneError" }));
        }
        const answer = await options.connect({ signal: abort.signal, resumptionHandle: options.resumptionHandle || "" });
        if (closed) return;
        if (answer?.provider !== "gemini-live" || typeof answer.token !== "string" || !answer.token.startsWith("auth_tokens/")) {
          throw providerError("Gemini geçerli bir ses jetonu döndürmedi.", "voice_provider_invalid_response");
        }
        if (!validWsUrl(answer.wsUrl)) {
          throw providerError("Gemini ses adresi doğrulanamadı.", "voice_provider_invalid_response");
        }
        model = String(answer.model || "gemini-4-live").slice(0, 120);
        const socketUrl = answer.wsUrl + (answer.wsUrl.includes("?") ? "&" : "?") + "access_token=" + encodeURIComponent(answer.token);
        ws = new WS(socketUrl);
        ws.onopen = () => {
          if (closed) return;
          sendRaw({ setup: { model: "models/" + model } });
        };
        ws.onmessage = event => {
          messageChain = messageChain.then(() => processMessage(event?.data)).catch(() => {});
        };
        ws.onerror = () => {
          if (!closed) fail(providerError("Gemini ses bağlantısı kurulamadı. Yeniden deneyebilirsin.", "voice_provider_unavailable"));
        };
        ws.onclose = () => {
          if (!closed) fail(providerError("Gemini ses bağlantısı kapandı. Yeniden başlatabilirsin.", "voice_provider_unavailable"));
        };
      } catch (error) {
        if (!closed) {
          fail(["NotAllowedError", "PermissionDeniedError"].includes(error?.name)
            ? Object.assign(new Error("Mikrofon iznini açıp yeniden dene."), { name: error.name })
            : error);
        }
      }
    }

    void connect();
    return session;
  }

  // Yedeğe geçiş kuralı (Oti ile aynı): yalnız sağlayıcı/bağlantı hatasında OpenAI'ye geçilir.
  // Mikrofon izni, Gitmapp ses kotası/hız sınırı ve oturum yetkisi hataları yedekte de aynı sonucu verir.
  function canFallback(error) {
    if (!error || error.name === "AbortError") return false;
    const code = String(error.code || ""), scope = error.scope, status = Number(error.status) || 0;
    const message = String(error.message || "");
    if (code.startsWith("microphone_") || ["NotAllowedError", "PermissionDeniedError", "NotFoundError", "NotReadableError", "SecurityError", "MicError", "MicrophoneError", "MicrophoneTimeoutError"].includes(error.name) ||
      /mikrofon (?:izni bekleniyor|bulunamadı|açılamadı|bağlantısı kesildi)/i.test(message)) return false;
    if (scope === "voice" || (status === 429 && scope !== "provider")) return false;
    if ([400, 401, 403, 404, 409, 410].includes(status) && scope !== "provider") return false;
    return true;
  }

  root.GitmappGeminiLive = { createSession, canFallback };
})(typeof window !== "undefined" ? window : globalThis);
