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
    let levelSource = "none";
    let activeAudio = null;
    let activeSource = null;
    let sharedAudioEl = null;
    let activeAbort = null;
    let activeFetchTimer = null;
    let speakGen = 0;
    let cloudCooldownUntil = 0;
    let thinkingPulseTimer = null;
    let levelTimer = null;
    let levelPhase = 0;
    let cancelSpeech = null;
    let finishPlayback = null;
    let activeRecognizer = null;
    let resumeAttempt = null;
    const subscribers = new Set();

    function snapshot() {
      return {
        muted,
        speaking,
        thinking,
        listening,
        level,
        levelSource,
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
        if (!ctx || ctx.state === "closed") { ctx = new Ctor(); resumeAttempt = null; }
        if ((ctx.state === "suspended" || ctx.state === "interrupted") && typeof ctx.resume === "function" && !resumeAttempt) {
          const context = ctx;
          const attempt = { context, promise: null };
          resumeAttempt = attempt;
          // Call resume in the original tap handler, before any asynchronous work.
          attempt.promise = Promise.resolve(context.resume()).then(() => context.state === "running", () => false);
          attempt.promise.then(() => { if (resumeAttempt === attempt) resumeAttempt = null; });
        }
        return ctx;
      } catch {
        resumeAttempt = null;
        return null;
      }
    }

    if (typeof win.addEventListener === "function") {
      try {
        win.addEventListener("gm:audio-claim", ev => {
          if (ev?.detail?.source && ev.detail.source !== "dotAudio") { activeRecognizer?.abort?.(); stopSpeaking(); }
        });
        win.addEventListener("gm:voice-stop-all", ev => {
          const src = ev?.detail?.source;
          if (src !== "dotAudio") activeRecognizer?.abort?.();
          if (src && src !== "dotAudio" && src !== "dotPanel") stopSpeaking();
        });
      } catch { }
    }

    function playTone(freq, { delay = 0, duration = 0.14, gain = 0.032, type = "sine", glideTo = null } = {}) {
      if (muted) return false;
      const ac = ensureContext();
      if (!ac || ac.state !== "running" || typeof ac.createOscillator !== "function" || typeof ac.createGain !== "function") return false;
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
        const first = playTone(392, { duration: 0.13, gain: 0.028, type: "sine", glideTo: 493.88 });
        return playTone(523.25, { delay: 0.08, duration: 0.18, gain: 0.03, type: "triangle" }) || first;
      }
      if (kind === "listen") {
        return playTone(523.25, { duration: 0.11, gain: 0.032, glideTo: 659.25 });
      }
      if (kind === "pause") {
        return playTone(440, { duration: 0.16, gain: 0.022, glideTo: 349.23 });
      }
      if (kind === "preview") {
        const first = playTone(587.33, { duration: 0.12, gain: 0.024 });
        return playTone(880, { delay: 0.07, duration: 0.16, gain: 0.026 }) || first;
      }
      if (kind === "attention") {
        const first = playTone(523.25, { duration: 0.13, gain: 0.032 });
        return playTone(659.25, { delay: 0.12, duration: 0.18, gain: 0.034 }) || first;
      }
      if (kind === "done") {
        const first = playTone(440, { duration: 0.11, gain: 0.025 });
        const second = playTone(554.37, { delay: 0.08, duration: 0.12, gain: 0.025 });
        return playTone(659.25, { delay: 0.16, duration: 0.2, gain: 0.028 }) || first || second;
      }
      return false;
    }

    function playThinkingPulse() {
      if (muted || !thinking || prefersReducedMotion()) return false;
      const first = playTone(293.66, { duration: 0.55, gain: 0.016, type: "sine", glideTo: 329.63 });
      return playTone(440, { delay: 0.06, duration: 0.5, gain: 0.012, type: "triangle", glideTo: 493.88 }) || first;
    }

    function stopThinking() {
      const wasThinking = thinking;
      thinking = false;
      if (thinkingPulseTimer) { clearInterval(thinkingPulseTimer); thinkingPulseTimer = null; }
      if (levelTimer) { clearInterval(levelTimer); levelTimer = null; }
      if (!speaking && !listening) { level = 0; levelSource = "none"; }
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
          if (!thinking || speaking || listening) return;
          levelPhase += 0.45;
          level = Number((0.28 + 0.34 * (0.5 + 0.5 * Math.sin(levelPhase))).toFixed(2));
          levelSource = "activity";
          emit();
        }, 180);
      }
      emit();
    }

    function stopSpeaking() {
      speakGen += 1;
      const cancel = cancelSpeech;
      cancelSpeech = null;
      cancel?.();
      const finish = finishPlayback;
      finishPlayback = null;
      finish?.(false);
      if (activeFetchTimer != null) { win.clearTimeout?.(activeFetchTimer); activeFetchTimer = null; }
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
      levelSource = "none";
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
        if (ac.state !== "running") {
          const pending = resumeAttempt?.context === ac ? resumeAttempt.promise : null;
          if (!pending) return false;
          const resumed = await new Promise(resolve => {
            let settled = false;
            let timer = null;
            const finish = ok => {
              if (settled) return;
              settled = true;
              if (timer != null) win.clearTimeout?.(timer);
              if (finishPlayback === finish) finishPlayback = null;
              resolve(ok && gen === speakGen && ac.state === "running");
            };
            finishPlayback = finish;
            timer = win.setTimeout?.(() => finish(false), 2500);
            pending.then(ok => finish(ok), () => finish(false));
          });
          if (!resumed) return false;
        }
        if (gen !== speakGen || ac.state !== "running") return false;
        const copy = typeof ab.slice === "function" ? ab.slice(0) : ab;
        const audioBuf = await ac.decodeAudioData(copy);
        if (!audioBuf || gen !== speakGen || ac.state !== "running") return false;
        const src = ac.createBufferSource();
        src.buffer = audioBuf;
        let analyser = null;
        try {
          analyser = ac.createAnalyser?.() || null;
          if (analyser) { analyser.fftSize = 256; src.connect(analyser); analyser.connect(ac.destination); }
          else src.connect(ac.destination);
        } catch { analyser = null; src.connect(ac.destination); }
        activeSource = src;
        return await new Promise(resolve => {
          let settled = false;
          let watchdog = null;
          let meterTimer = null;
          const onContextChange = () => { if (ac.state !== "running") done(false); };
          const done = ok => {
            if (settled) return;
            settled = true;
            if (watchdog != null) { try { win.clearTimeout?.(watchdog); } catch { } }
            if (meterTimer != null) { try { win.clearInterval?.(meterTimer); } catch { } }
            ac.removeEventListener?.("statechange", onContextChange);
            src.onended = null;
            if (!ok) { try { src.stop?.(); } catch { } }
            if (finishPlayback === done) finishPlayback = null;
            if (activeSource === src) activeSource = null;
            try { src.disconnect?.(); } catch { }
            try { analyser?.disconnect?.(); } catch { }
            if (gen === speakGen) { level = 0; levelSource = "none"; emit(); }
            resolve(!!ok && gen === speakGen && ac.state === "running");
          };
          finishPlayback = done;
          // Missing onended is a failure, never evidence of successful playback.
          watchdog = win.setTimeout?.(() => done(false), Math.max(4000, Math.round((Number(audioBuf.duration) || 8) * 1000) + 2500));
          ac.addEventListener?.("statechange", onContextChange);
          src.onended = () => done(true);
          try {
            src.start(0);
            if (analyser?.getFloatTimeDomainData && typeof win.setInterval === "function") {
              const samples = new Float32Array(analyser.fftSize || 256);
              meterTimer = win.setInterval(() => {
                if (settled || gen !== speakGen) return;
                try {
                  analyser.getFloatTimeDomainData(samples);
                  let sum = 0;
                  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
                  level = Math.min(1, Math.sqrt(sum / samples.length) * 3.5);
                  levelSource = "output";
                  emit();
                } catch { }
              }, 50);
            }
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
      const AbortCtor = win.AbortController || root.AbortController;
      const ctrl = typeof AbortCtor === "function" ? new AbortCtor() : null;
      activeAbort = ctrl;
      const fetchTimer = ctrl && typeof win.setTimeout === "function"
        ? win.setTimeout(() => { try { ctrl.abort(); } catch { } }, 10000)
        : null;
      activeFetchTimer = fetchTimer;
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
        if (activeFetchTimer === fetchTimer) activeFetchTimer = null;
        if (gen !== speakGen) return false;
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
          let watchdog = null;
          const finish = ok => {
            if (finished) return;
            finished = true;
            if (watchdog != null) { try { win.clearTimeout?.(watchdog); } catch { } }
            audio.onended = null;
            audio.onerror = null;
            if (finishPlayback === finish) finishPlayback = null;
            try { win.URL.revokeObjectURL(audioUrl); } catch { }
            if (!ok || audio === sharedAudioEl) {
              try {
                audio.pause?.();
                audio.removeAttribute?.("src");
                audio.load?.();
              } catch { }
            }
            if (activeAudio === audio) activeAudio = null;
            resolve(!!ok && gen === speakGen);
          };
          finishPlayback = finish;
          watchdog = win.setTimeout?.(() => finish(false), Math.max(18000, clean.length * 110 + 6000));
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
        if (activeFetchTimer === fetchTimer) activeFetchTimer = null;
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
        let currentUtterance = null;
        let retriedNoVoice = false;
        const refreshVoices = () => { activeVoice = pickTurkishVoice(synth); };
        synth.addEventListener?.("voiceschanged", refreshVoices);
        const clearStall = () => {
          if (stallTimer != null) { try { win.clearTimeout?.(stallTimer); } catch { } stallTimer = null; }
        };
        const detachUtterance = () => {
          if (!currentUtterance) return;
          currentUtterance.onstart = currentUtterance.onend = currentUtterance.onerror = currentUtterance.onboundary = null;
          currentUtterance = null;
        };
        const done = ok => {
          if (settled) return;
          settled = true;
          clearStall();
          detachUtterance();
          synth.removeEventListener?.("voiceschanged", refreshVoices);
          if (finishPlayback === done) finishPlayback = null;
          if (!ok && gen === speakGen) { try { synth.cancel?.(); } catch { } }
          resolve(!!ok && gen === speakGen);
        };
        finishPlayback = done;
        const speakChunk = (chunkIdx, useVoice) => {
          if (settled || gen !== speakGen) return done(false);
          detachUtterance();
          const u = new Utter(parts[chunkIdx]);
          currentUtterance = u;
          u.lang = "tr-TR";
          u.rate = Number(opts.rate) || 1.03;
          u.pitch = Number(opts.pitch) || 1.0;
          if (useVoice) u.voice = useVoice;
          let started = false;
          const ownsUtterance = () => !settled && gen === speakGen && currentUtterance === u;
          const retryDefaultVoice = () => {
            if (!ownsUtterance() || !useVoice || retriedNoVoice || started) return false;
            retriedNoVoice = true;
            activeVoice = null;
            // Detach before cancel: WebKit may synchronously report interruption.
            detachUtterance();
            try { synth.cancel?.(); } catch { }
            speakChunk(chunkIdx, null);
            return true;
          };
          clearStall();
          if (typeof win.setTimeout === "function") {
            stallTimer = win.setTimeout(() => {
              if (!ownsUtterance()) return;
              if (!retryDefaultVoice()) done(false);
            }, 3000);
          }
          u.onstart = () => {
            if (!ownsUtterance()) return;
            started = true;
            clearStall();
            level = 0.45;
            levelSource = "speech";
            emit();
            // Some engines start successfully and never report end/error.
            stallTimer = win.setTimeout?.(() => { if (ownsUtterance()) done(false); }, Math.max(10000, Math.min(45000, u.text.length * 115 + 5000)));
          };
          u.onboundary = () => {
            if (!ownsUtterance()) return;
            level = level === 0.45 ? 0.65 : 0.45;
            levelSource = "speech";
            emit();
          };
          u.onend = () => {
            if (!ownsUtterance()) return;
            clearStall();
            next();
          };
          u.onerror = ev => {
            if (!ownsUtterance()) return;
            clearStall();
            const code = ev?.error || "";
            if (code === "canceled" || code === "interrupted" || code === "not-allowed") return done(false);
            if (retryDefaultVoice()) return;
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
      activeRecognizer?.abort?.();
      try { win.dispatchEvent?.(new win.CustomEvent("gm:audio-claim", { detail: { source: "dotAudio" } })); } catch { }
      const gen = speakGen;
      speaking = true;
      level = 0;
      levelSource = "none";
      let mode = "none";
      let cancel = null;
      const canceled = new Promise(resolve => { cancel = () => resolve("canceled"); cancelSpeech = cancel; });
      emit();
      try { opts.onStart?.(); } catch { }
      try {
        const playback = (async () => {
          if (gen !== speakGen) return "none";
          if (!opts.browserOnly && await speakViaCloud(clean, opts, gen)) return "cloud";
          // cloudOnly: never fall back to the device's own (browser) voice.
          if (!opts.cloudOnly && gen === speakGen && await speakViaBrowser(clean, opts, gen)) return "browser";
          return "none";
        })();
        const result = await Promise.race([playback, canceled]);
        if (result !== "canceled" && gen === speakGen) mode = result;
      } finally {
        if (cancelSpeech === cancel) cancelSpeech = null;
        if (gen === speakGen) {
          speaking = false;
          level = 0;
          levelSource = "none";
          emit();
          try { opts.onEnd?.({ mode }); } catch { }
        }
      }
      return { ok: mode !== "none", mode, ...(gen !== speakGen ? { reason: "canceled" } : {}) };
    }

    function createRecognizer({ lang = "tr-TR", continuous = false, interimResults = true, onResult, onFinal, onState, onError } = {}) {
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) {
        return {
          supported: false,
          active: false,
          starting: false,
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
      let starting = false;
      let generation = 0;
      let startTimer = null;
      let idleTimer = null;
      let stopTimer = null;
      let finishCurrent = null;
      const notifyError = (message, code) => { try { onError?.(message, code); } catch { } };
      const clearTimers = () => {
        for (const timer of [startTimer, idleTimer, stopTimer]) if (timer != null) win.clearTimeout?.(timer);
        startTimer = idleTimer = stopTimer = null;
      };
      function setRecState(val) {
        active = val;
        if (activeRecognizer === controller || !activeRecognizer) listening = val;
        if (!val && !thinking && !speaking) level = 0;
        emit();
        try { onState?.(val); } catch { }
      }
      const controller = {
        supported: true,
        get active() { return active; },
        get starting() { return starting; },
        start() {
          if (active || starting) return true;
          if (rec) controller.abort();
          if (activeRecognizer && activeRecognizer !== controller) activeRecognizer.abort();
          stopSpeaking();
          stopThinking();
          unlock();
          cue("listen");
          const token = ++generation;
          try {
            const instance = new Ctor();
            rec = instance;
            starting = true;
            activeRecognizer = controller;
            instance.lang = lang;
            instance.continuous = continuous;
            instance.interimResults = interimResults;
            let finalText = "";
            let finalEmitted = false;
            const finalSegments = new Map();
            const ownsSession = () => generation === token && rec === instance;
            const finish = ({ deliverFinal = false, abort = false } = {}) => {
              if (!ownsSession()) return;
              generation += 1;
              const finishedGeneration = generation;
              clearTimers();
              instance.onstart = instance.onresult = instance.onerror = instance.onend = null;
              rec = null;
              starting = false;
              finishCurrent = null;
              if (activeRecognizer === controller) activeRecognizer = null;
              if (abort) { try { instance.abort?.(); } catch { } }
              setRecState(false);
              if (deliverFinal && finalText && !finalEmitted && generation === finishedGeneration) {
                finalEmitted = true;
                try { onFinal?.(finalText); } catch { }
              }
            };
            finishCurrent = finish;
            const armIdleDeadline = () => {
              if (idleTimer != null) win.clearTimeout?.(idleTimer);
              idleTimer = win.setTimeout?.(() => {
                if (!ownsSession()) return;
                finish({ abort: true });
                notifyError("Ses girişi yanıt vermedi. Yeniden başlatıp konuşabilirsin.", "no-speech");
              }, 30000);
            };
            instance.onstart = () => {
              if (!ownsSession()) return;
              if (startTimer != null) win.clearTimeout?.(startTimer);
              startTimer = null;
              starting = false;
              armIdleDeadline();
              setRecState(true);
            };
            instance.onresult = ev => {
              if (!ownsSession()) return;
              armIdleDeadline();
              let interim = "";
              let batchFinal = "";
              for (let i = ev.resultIndex || 0; i < (ev.results?.length || 0); i++) {
                const res = ev.results[i];
                const txt = String(res?.[0]?.transcript || "").trim();
                if (!txt) continue;
                if (res.isFinal) { finalSegments.set(i, txt); batchFinal += (batchFinal ? " " : "") + txt; }
                else interim += (interim ? " " : "") + txt;
              }
              finalText = Array.from(finalSegments.entries()).sort((a, b) => a[0] - b[0]).map(entry => entry[1]).join(" ");
              try { onResult?.({ finalText, interim, text: (finalText + " " + interim).trim(), isFinal: !!batchFinal && !interim }); } catch { }
              if (ownsSession() && batchFinal && !continuous) finish({ deliverFinal: true, abort: true });
            };
            instance.onerror = ev => {
              if (!ownsSession()) return;
              const code = ev?.error || "";
              finish({ abort: true });
              if (code === "aborted") return;
              const msg = code === "not-allowed" || code === "service-not-allowed"
                ? "Mikrofon izni kapalı. Adres çubuğundan izin verebilir veya yazarak devam edebilirsin."
                : code === "no-speech"
                  ? "Ses algılanmadı. Mikrofona yaklaşıp yeniden dene."
                  : code === "audio-capture"
                    ? "Mikrofon aygıtı bulunamadı."
                    : code === "network"
                      ? "Ses bağlantısı kesildi. Bağlantını kontrol edip yeniden deneyebilirsin."
                    : code === "language-not-supported"
                      ? "Bu cihaz seçilen konuşma dilini desteklemiyor; yazarak devam edebilirsin."
                    : "Ses tanıma tamamlanamadı; yeniden deneyebilirsin.";
              notifyError(msg, code);
            };
            instance.onend = () => {
              if (ownsSession()) finish({ deliverFinal: continuous });
            };
            startTimer = win.setTimeout?.(() => {
              if (!ownsSession() || !starting) return;
              finish({ abort: true });
              notifyError("Mikrofon zamanında açılamadı. Yeniden başlatıp konuşabilirsin.", "audio-capture");
            }, 6000);
            instance.start();
            return true;
          } catch (err) {
            if (finishCurrent) finishCurrent({ abort: true });
            else { clearTimers(); starting = false; setRecState(false); }
            notifyError(err?.message || "Mikrofon başlatılamadı.", err?.name === "NotAllowedError" ? "not-allowed" : "audio-capture");
            return false;
          }
        },
        stop() {
          if (!rec) return;
          const finish = finishCurrent;
          if (stopTimer == null) stopTimer = win.setTimeout?.(() => finish?.({ deliverFinal: true, abort: true }), 1500);
          try { rec.stop?.(); } catch { finish?.({ deliverFinal: true, abort: true }); }
        },
        abort() {
          finishCurrent?.({ abort: true });
        }
      };
      return controller;
    }

    function unlock() {
      const ac = ensureContext();
      if (ac) {
        try {
          if (typeof ac.createBuffer === "function" && typeof ac.createBufferSource === "function") {
            const buf = ac.createBuffer(1, 1, 22050);
            const src = ac.createBufferSource();
            src.buffer = buf;
            src.onended = () => { try { src.disconnect?.(); } catch { } };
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
