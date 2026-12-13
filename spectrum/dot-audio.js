(function (root) {
  "use strict";

  const MUTE_KEY = "gm.dot.muted";

  function safeStorageGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch { return null; }
  }

  function safeStorageSet(key, val) {
    try { if (root.localStorage) root.localStorage.setItem(key, val); } catch { }
  }

  function prefersReducedMotion() {
    try {
      return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch { return false; }
  }

  function cleanSpeechText(raw) {
    return String(raw || "")
      .replace(/```[\s\S]*?```/g, " kod bloğu ")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
      .replace(/https?:\/\/\S+/gi, " bağlantı ")
      .replace(/[*_`>#~]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1100);
  }

  function splitSpeechParts(text, maxLen = 240) {
    const clean = cleanSpeechText(text);
    if (!clean) return [];
    const sentences = clean.split(/(?<=[.!?…])\s+/).filter(Boolean);
    const parts = [];
    let current = "";
    for (const s of sentences) {
      if ((current + " " + s).trim().length <= maxLen) {
        current = (current + " " + s).trim();
      } else {
        if (current) parts.push(current);
        if (s.length <= maxLen) {
          current = s;
        } else {
          for (let i = 0; i < s.length; i += maxLen) {
            parts.push(s.slice(i, i + maxLen));
          }
          current = "";
        }
      }
    }
    if (current) parts.push(current);
    return parts;
  }

  function pickTurkishVoice(synth) {
    try {
      const voices = synth?.getVoices?.() || [];
      const trVoices = voices.filter(v => /^tr/i.test(String(v?.lang || "")));
      if (!trVoices.length) return null;
      const scored = trVoices.slice().sort((a, b) => {
        const score = v => {
          const n = String(v?.name || "").toLowerCase();
          let s = 0;
          if (/natural|neural|google|microsoft|emel|ahmet|yelda|tolga/i.test(n)) s += 5;
          if (/tr[-_]tr/i.test(String(v?.lang || ""))) s += 2;
          if (v?.localService === false) s += 1;
          return s;
        };
        return score(b) - score(a);
      });
      return scored[0] || trVoices[0] || null;
    } catch {
      return null;
    }
  }

  function createDotAudio(win = root) {
    let ctx = null;
    let muted = safeStorageGet(MUTE_KEY) === "1";
    let speaking = false;
    let thinking = false;
    let listening = false;
    let level = 0;
    let activeAudio = null;
    let activeSource = null;
    let sharedAudioEl = null;
    let activeAbort = null;
    let speakGen = 0;
    let cloudCooldownUntil = 0;
    let thinkingPulseTimer = null;
    let levelTimer = null;
    let levelPhase = 0;
    const subscribers = new Set();

    function snapshot() {
      return {
        muted,
        speaking,
        thinking,
        listening,
        level,
        speechSupported: !!(win.SpeechRecognition || win.webkitSpeechRecognition),
        synthSupported: !!win.speechSynthesis
      };
    }

    function emit() {
      const s = snapshot();
      for (const fn of subscribers) {
        try { fn(s); } catch { }
      }
    }

    function ensureContext() {
      try {
        const Ctor = win.AudioContext || win.webkitAudioContext;
        if (!Ctor) return null;
        if (!ctx || ctx.state === "closed") ctx = new Ctor();
        if ((ctx.state === "suspended" || ctx.state === "interrupted") && typeof ctx.resume === "function") {
          ctx.resume().catch(() => { });
        }
        return ctx;
      } catch {
        return null;
      }
    }

    if (typeof win.addEventListener === "function") {
      try {
        win.addEventListener("gm:audio-claim", ev => {
          if (ev?.detail?.source && ev.detail.source !== "dotAudio") stopSpeaking();
        });
        win.addEventListener("gm:voice-stop-all", ev => {
          const src = ev?.detail?.source;
          if (src && src !== "dotAudio" && src !== "dotPanel") stopSpeaking();
        });
      } catch { }
    }

    function playTone(freq, { delay = 0, duration = 0.14, gain = 0.032, type = "sine", glideTo = null } = {}) {
      if (muted) return false;
      const ac = ensureContext();
      if (!ac || typeof ac.createOscillator !== "function" || typeof ac.createGain !== "function") return false;
      try {
        const now = (ac.currentTime || 0) + delay;
        const osc = ac.createOscillator();
        const amp = ac.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, now + duration);
        amp.gain.setValueAtTime(0.0001, now);
        amp.gain.exponentialRampToValueAtTime(Math.min(0.045, Math.max(0.004, gain)), now + Math.min(0.035, duration * 0.3));
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(amp);
        amp.connect(ac.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
        return true;
      } catch {
        return false;
      }
    }

    function cue(kind) {
      if (muted) return false;
      if (kind === "wake") {
        playTone(392, { duration: 0.13, gain: 0.028, type: "sine", glideTo: 493.88 });
        playTone(523.25, { delay: 0.08, duration: 0.18, gain: 0.03, type: "triangle" });
        return true;
      }
      if (kind === "listen") {
        playTone(523.25, { duration: 0.11, gain: 0.032, glideTo: 659.25 });
        return true;
      }
      if (kind === "pause") {
        playTone(440, { duration: 0.16, gain: 0.022, glideTo: 349.23 });
        return true;
      }
      if (kind === "preview") {
        playTone(587.33, { duration: 0.12, gain: 0.024 });
        playTone(880, { delay: 0.07, duration: 0.16, gain: 0.026 });
        return true;
      }
      if (kind === "attention") {
        playTone(523.25, { duration: 0.13, gain: 0.032 });
        playTone(659.25, { delay: 0.12, duration: 0.18, gain: 0.034 });
        return true;
      }
      if (kind === "done") {
        playTone(440, { duration: 0.11, gain: 0.025 });
        playTone(554.37, { delay: 0.08, duration: 0.12, gain: 0.025 });
        playTone(659.25, { delay: 0.16, duration: 0.2, gain: 0.028 });
        return true;
      }
      return false;
    }

    function playThinkingPulse() {
      if (muted || !thinking || prefersReducedMotion()) return false;
      playTone(293.66, { duration: 0.55, gain: 0.016, type: "sine", glideTo: 329.63 });
      playTone(440, { delay: 0.06, duration: 0.5, gain: 0.012, type: "triangle", glideTo: 493.88 });
      return true;
    }

    function stopThinking() {
      const wasThinking = thinking;
      thinking = false;
      if (thinkingPulseTimer) { clearInterval(thinkingPulseTimer); thinkingPulseTimer = null; }
      if (levelTimer && !speaking) { clearInterval(levelTimer); levelTimer = null; level = 0; }
      if (wasThinking) emit();
    }

    function startThinking() {
      if (thinking) return;
      thinking = true;
      if (!muted && !prefersReducedMotion()) playThinkingPulse();
      if (!thinkingPulseTimer) {
        thinkingPulseTimer = setInterval(() => {
          if (thinking && !speaking && !muted && !prefersReducedMotion()) {
            playThinkingPulse();
          }
        }, 2150);
      }
      if (!levelTimer) {
        levelTimer = setInterval(() => {
          if (!thinking && !speaking && !listening) { level = 0; return; }
          levelPhase += 0.45;
          level = Number((0.28 + 0.34 * (0.5 + 0.5 * Math.sin(levelPhase))).toFixed(2));
          emit();
        }, 180);
      }
      emit();
    }

    function stopSpeaking() {
      speakGen += 1;
      if (activeAbort) {
        try { activeAbort.abort(); } catch { }
        activeAbort = null;
      }
      if (activeSource) {
        try {
          activeSource.onended = null;
          activeSource.stop?.();
          activeSource.disconnect?.();
        } catch { }
        activeSource = null;
      }
      if (activeAudio) {
        try {
          activeAudio.pause();
          if (activeAudio._dotUrl) win.URL?.revokeObjectURL?.(activeAudio._dotUrl);
          if (activeAudio === sharedAudioEl) {
            activeAudio.removeAttribute?.("src");
            activeAudio.load?.();
          }
        } catch { }
        activeAudio = null;
      }
      try { win.speechSynthesis?.cancel?.(); } catch { }
      const was = speaking;
      speaking = false;
      if (!thinking && !listening) {
        if (levelTimer) { clearInterval(levelTimer); levelTimer = null; }
        level = 0;
      }
      if (was) emit();
    }

    function readAuthToken(opts) {
      if (opts?.token) return String(opts.token);
      const raw = safeStorageGet("gms_tok") || safeStorageGet("gm_tok") || "";
      if (!raw) return "";
      try {
        const parsed = JSON.parse(raw);
        return typeof parsed === "string" ? parsed : raw;
      } catch {
        return raw;
      }
    }

    async function playArrayBufferWithContext(ab, gen) {
      const ac = ensureContext();
      if (!ac || typeof ac.decodeAudioData !== "function" || typeof ac.createBufferSource !== "function") {
        return false;
      }
      try {
        if ((ac.state === "suspended" || ac.state === "interrupted") && typeof ac.resume === "function") {
          await ac.resume().catch(() => { });
        }
        const copy = typeof ab.slice === "function" ? ab.slice(0) : ab;
        const audioBuf = await ac.decodeAudioData(copy);
        if (!audioBuf || gen !== speakGen) return false;
        const src = ac.createBufferSource();
        src.buffer = audioBuf;
        src.connect(ac.destination);
        activeSource = src;
        return await new Promise(resolve => {
          let settled = false;
          const watchdog = typeof win.setTimeout === "function"
            ? win.setTimeout(() => done(true), Math.max(4000, Math.round((Number(audioBuf.duration) || 8) * 1000) + 2500))
            : null;
          const done = ok => {
            if (settled) return;
            settled = true;
            if (watchdog != null) { try { win.clearTimeout?.(watchdog); } catch { } }
            if (activeSource === src) activeSource = null;
            try { src.disconnect?.(); } catch { }
            resolve(ok);
          };
          src.onended = () => done(true);
          try {
            src.start(0);
          } catch {
            done(false);
          }
        });
      } catch {
        return false;
      }
    }

    async function speakViaCloud(clean, opts, gen) {
      if (!opts.ignoreCooldown && Date.now() < cloudCooldownUntil) {
        return false;
      }
      if (typeof win.fetch !== "function") {
        return false;
      }
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      activeAbort = ctrl;
      const fetchTimer = ctrl && typeof win.setTimeout === "function"
        ? win.setTimeout(() => { try { ctrl.abort(); } catch { } }, 10000)
        : null;
      try {
        const apiOrigin = String((win.GMS_CONFIG && win.GMS_CONFIG.api) || "").replace(/\/+$/, "");
        const tok = readAuthToken(opts);
        const headers = { "Content-Type": "application/json" };
        if (tok) headers.Authorization = "Bearer " + tok;
        const res = await win.fetch(apiOrigin + "/api/ai/tts", {
          method: "POST",
          headers,
          body: JSON.stringify({ text: clean.slice(0, 1100), voice: opts.voice || "nova" }),
          ...(ctrl ? { signal: ctrl.signal } : {})
        });
        if (fetchTimer != null) { try { win.clearTimeout?.(fetchTimer); } catch { } }
        if (res && (res.status === 502 || res.status === 503)) {
          cloudCooldownUntil = Date.now() + 45000;
          return false;
        }
        if (!res || !res.ok || gen !== speakGen) return false;
        const blob = typeof res.blob === "function" ? await res.blob() : null;
        if (blob && !blob.size) return false;
        if (gen !== speakGen) return false;

        let ab = null;
        if (blob && typeof blob.arrayBuffer === "function") {
          ab = await blob.arrayBuffer().catch(() => null);
        } else if (typeof res.arrayBuffer === "function") {
          ab = await res.arrayBuffer().catch(() => null);
        }
        if (gen !== speakGen) return false;
        if (ab && ab.byteLength) {
          const ctxOk = await playArrayBufferWithContext(ab, gen);
          if (ctxOk || gen !== speakGen) return ctxOk;
        }

        if (!blob || !win.URL?.createObjectURL || (typeof win.Audio !== "function" && !sharedAudioEl)) {
          return false;
        }
        const audioUrl = win.URL.createObjectURL(blob);
        const audio = sharedAudioEl || new win.Audio(audioUrl);
        if (audio === sharedAudioEl) {
          audio.src = audioUrl;
        }
        audio._dotUrl = audioUrl;
        activeAudio = audio;
        return await new Promise(resolve => {
          let finished = false;
          const watchdog = typeof win.setTimeout === "function"
            ? win.setTimeout(() => finish(false), 18000)
            : null;
          const finish = ok => {
            if (finished) return;
            finished = true;
            if (watchdog != null) { try { win.clearTimeout?.(watchdog); } catch { } }
            try { win.URL.revokeObjectURL(audioUrl); } catch { }
            if (audio === sharedAudioEl) {
              try {
                audio.pause?.();
                audio.removeAttribute?.("src");
                audio.load?.();
              } catch { }
            }
            if (activeAudio === audio) activeAudio = null;
            resolve(ok);
          };
          audio.onended = () => finish(true);
          audio.onerror = () => finish(false);
          try {
            const p = audio.play();
            if (p && typeof p.then === "function") {
              p.catch(() => finish(false));
            }
          } catch {
            finish(false);
          }
        });
      } catch {
        return false;
      } finally {
        if (fetchTimer != null) { try { win.clearTimeout?.(fetchTimer); } catch { } }
        if (activeAbort === ctrl) activeAbort = null;
      }
    }

    function speakViaBrowser(clean, opts, gen) {
      const synth = win.speechSynthesis;
      const Utter = win.SpeechSynthesisUtterance;
      if (!synth || typeof synth.speak !== "function" || typeof Utter !== "function") {
        return Promise.resolve(false);
      }
      const parts = splitSpeechParts(clean);
      if (!parts.length) return Promise.resolve(false);
      let activeVoice = pickTurkishVoice(synth);
      return new Promise(resolve => {
        let idx = 0;
        let settled = false;
        let stallTimer = null;
        let retriedNoVoice = false;
        const keepAlive = typeof win.setInterval === "function"
          ? win.setInterval(() => { try { synth.resume?.(); } catch { } }, 4000)
          : null;
        const clearStall = () => {
          if (stallTimer != null) { try { win.clearTimeout?.(stallTimer); } catch { } stallTimer = null; }
        };
        const done = ok => {
          if (settled) return;
          settled = true;
          clearStall();
          if (keepAlive != null) { try { win.clearInterval?.(keepAlive); } catch { } }
          resolve(ok);
        };
        const speakChunk = (chunkIdx, useVoice) => {
          if (settled || gen !== speakGen) return done(false);
          const u = new Utter(parts[chunkIdx]);
          u.lang = "tr-TR";
          u.rate = Number(opts.rate) || 1.03;
          u.pitch = Number(opts.pitch) || 1.0;
          if (useVoice) u.voice = useVoice;
          let started = false;
          clearStall();
          if (typeof win.setTimeout === "function") {
            stallTimer = win.setTimeout(() => {
              if (settled || started || gen !== speakGen) return;
              if (useVoice && !retriedNoVoice) {
                retriedNoVoice = true;
                activeVoice = null;
                try { synth.cancel?.(); } catch { }
                speakChunk(chunkIdx, null);
              } else {
                done(false);
              }
            }, 3000);
          }
          u.onstart = () => {
            started = true;
            clearStall();
          };
          u.onend = () => {
            clearStall();
            next();
          };
          u.onerror = () => {
            clearStall();
            if (useVoice && !retriedNoVoice) {
              retriedNoVoice = true;
              activeVoice = null;
              speakChunk(chunkIdx, null);
              return;
            }
            done(false);
          };
          try {
            synth.resume?.();
            synth.speak(u);
          } catch {
            clearStall();
            done(false);
          }
        };
        const next = () => {
          if (settled || gen !== speakGen) return done(false);
          if (idx >= parts.length) return done(true);
          speakChunk(idx++, activeVoice);
        };
        if (synth.speaking || synth.pending) {
          try { synth.cancel?.(); } catch { }
          if (typeof win.setTimeout === "function") {
            win.setTimeout(() => next(), 60);
            return;
          }
        }
        next();
      });
    }

    async function speak(rawText, opts = {}) {
      stopThinking();
      stopSpeaking();
      const clean = cleanSpeechText(rawText);
      if (!clean) return { ok: false, reason: "empty" };
      if (muted && !opts.force) return { ok: false, reason: "muted" };
      try { win.dispatchEvent?.(new win.CustomEvent("gm:audio-claim", { detail: { source: "dotAudio" } })); } catch { }
      const gen = speakGen;
      speaking = true;
      level = 0.65;
      emit();
      opts.onStart?.();
      let mode = "none";
      try {
        if (!opts.browserOnly) {
          const cloudOk = await speakViaCloud(clean, opts, gen);
          if (cloudOk) mode = "cloud";
        }
        if (mode === "none" && gen === speakGen) {
          const browserOk = await speakViaBrowser(clean, opts, gen);
          if (browserOk) mode = "browser";
        }
      } finally {
        if (gen === speakGen) {
          speaking = false;
          level = 0;
          emit();
          opts.onEnd?.({ mode });
        }
      }
      return { ok: mode !== "none", mode };
    }

    function createRecognizer({ lang = "tr-TR", continuous = false, interimResults = true, onResult, onFinal, onState, onError } = {}) {
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) {
        return {
          supported: false,
          start() {
            onError?.("Bu tarayıcı yerleşik ses tanımayı desteklemiyor; yazılı veya Realtime modunu kullanabilirsin.");
            return false;
          },
          stop() { },
          abort() { }
        };
      }
      let rec = null;
      let active = false;
      function setRecState(val) {
        active = val;
        listening = val;
        if (!val && !thinking && !speaking) level = 0;
        if (val) level = 0.72;
        emit();
        onState?.(val);
      }
      return {
        supported: true,
        get active() { return active; },
        start() {
          stopSpeaking();
          stopThinking();
          unlock();
          cue("listen");
          try {
            rec = new Ctor();
            rec.lang = lang;
            rec.continuous = continuous;
            rec.interimResults = interimResults;
            let finalText = "";
            rec.onstart = () => setRecState(true);
            rec.onresult = ev => {
              let interim = "";
              let batchFinal = "";
              for (let i = ev.resultIndex || 0; i < (ev.results?.length || 0); i++) {
                const res = ev.results[i];
                const txt = String(res?.[0]?.transcript || "").trim();
                if (!txt) continue;
                if (res.isFinal) batchFinal += (batchFinal ? " " : "") + txt;
                else interim += (interim ? " " : "") + txt;
              }
              if (batchFinal) finalText = (finalText + " " + batchFinal).trim();
              onResult?.({ finalText, interim, text: (finalText + " " + interim).trim(), isFinal: !!batchFinal && !interim });
              if (batchFinal && !continuous) {
                onFinal?.(finalText);
              }
            };
            rec.onerror = ev => {
              const code = ev?.error || "";
              if (code === "aborted") { setRecState(false); return; }
              const msg = code === "not-allowed" || code === "service-not-allowed"
                ? "Mikrofon izni kapalı. Adres çubuğundan izin verebilir veya yazarak devam edebilirsin."
                : code === "no-speech"
                  ? "Ses algılanmadı. Mikrofona yaklaşıp yeniden dene."
                  : code === "audio-capture"
                    ? "Mikrofon aygıtı bulunamadı."
                    : "Ses tanıma tamamlanamadı; yeniden deneyebilirsin.";
              setRecState(false);
              onError?.(msg, code);
            };
            rec.onend = () => {
              const wasActive = active;
              setRecState(false);
              if (wasActive && finalText && continuous) onFinal?.(finalText);
            };
            rec.start();
            return true;
          } catch (err) {
            setRecState(false);
            onError?.(err?.message || "Mikrofon başlatılamadı.");
            return false;
          }
        },
        stop() {
          try { rec?.stop?.(); } catch { }
        },
        abort() {
          try { rec?.abort?.(); } catch { }
          setRecState(false);
        }
      };
    }

    function unlock() {
      const ac = ensureContext();
      if (ac) {
        try {
          if (typeof ac.createBuffer === "function" && typeof ac.createBufferSource === "function") {
            const buf = ac.createBuffer(1, 1, 22050);
            const src = ac.createBufferSource();
            src.buffer = buf;
            src.connect(ac.destination);
            src.start(0);
          }
        } catch { }
      }
      const d = win?.document;
      if (!sharedAudioEl && d && typeof d.createElement === "function") {
        try {
          const el = d.createElement("audio");
          if (el) {
            el.playsInline = true;
            try { el.setAttribute?.("playsinline", ""); } catch { }
            sharedAudioEl = el;
          }
        } catch { }
      }
      return ac;
    }

    function setMuted(next) {
      muted = !!next;
      safeStorageSet(MUTE_KEY, muted ? "1" : "0");
      if (muted) stopSpeaking();
      emit();
      return muted;
    }

    return {
      get muted() { return muted; },
      setMuted,
      isMuted: () => muted,
      unlock,
      getAudioContext: ensureContext,
      cue,
      startThinking,
      stopThinking,
      speak,
      stopSpeaking,
      createRecognizer,
      cleanSpeechText,
      pickTurkishVoice,
      getState: snapshot,
      onChange(fn) {
        if (typeof fn !== "function") return () => { };
        subscribers.add(fn);
        return () => subscribers.delete(fn);
      }
    };
  }

  const instance = createDotAudio(root);
  instance.createDotAudio = createDotAudio;
  root.GitmappDotAudio = instance;

  if (typeof module === "object" && module && module.exports) {
    module.exports = instance;
  }
})(typeof window !== "undefined" ? window : globalThis);
