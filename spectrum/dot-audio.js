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
    let ringTimer = null;
    let ringNodes = new Set();
    let cancelSpeech = null;
    let finishPlayback = null;
    let activeRecognizer = null;
    let resumeAttempt = null;
    const subscribers = new Set();

    function timeGreeting(now = new Date()) {
      const hour = now && typeof now.getHours === "function" ? now.getHours() : new Date().getHours();
      if (hour >= 5 && hour < 12) return "Günaydın, ben Oti. Merhaba, bugün ne yapıyoruz?";
      if (hour >= 12 && hour < 18) return "İyi günler, ben Oti. Merhaba, bugün ne yapıyoruz?";
      if (hour >= 18 && hour < 22) return "İyi akşamlar, ben Oti. Merhaba, bugün ne yapıyoruz?";
      return "İyi geceler, ben Oti. Merhaba, bugün ne yapıyoruz?";
    }

    function snapshot() {
      return {
        muted,
        speaking,
        thinking,
        listening,
        level,
        levelSource,
        speechSupported: false,
        synthSupported: false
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

    function playTone(freq, { delay = 0, duration = 0.14, gain = 0.032, type = "sine", glideTo = null, trackRing = false } = {}) {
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
        amp.gain.exponentialRampToValueAtTime(Math.min(0.055, Math.max(0.004, gain)), now + Math.min(0.035, duration * 0.3));
        amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(amp);
        amp.connect(ac.destination);
        if (trackRing) {
          const node = { osc, amp };
          ringNodes.add(node);
          osc.onended = () => {
            ringNodes.delete(node);
            try { osc.disconnect?.(); amp.disconnect?.(); } catch { }
          };
        }
        osc.start(now);
        osc.stop(now + duration + 0.02);
        return true;
      } catch {
        return false;
      }
    }

    function playRingBurst() {
      if (muted) return false;
      const first = playTone(425, { duration: 0.85, gain: 0.042, type: "sine", trackRing: true });
      const second = playTone(440, { duration: 0.85, gain: 0.032, type: "sine", trackRing: true });
      return first || second;
    }

    function stopRinging() {
      if (ringTimer) {
        try { (win.clearInterval || clearInterval)(ringTimer); } catch { }
        ringTimer = null;
      }
      for (const node of [...ringNodes]) {
        ringNodes.delete(node);
        try {
          node.osc.onended = null;
          node.osc.stop?.();
          node.osc.disconnect?.();
          node.amp.disconnect?.();
        } catch { }
      }
    }

    function startRinging() {
      if (muted) return false;
      const ac = ensureContext();
      if (ringTimer) return true;
      const fired = playRingBurst();
      const setInt = win.setInterval || setInterval;
      if (typeof setInt === "function") {
        ringTimer = setInt(() => {
          if (muted) { stopRinging(); return; }
          playRingBurst();
        }, 2600);
      }
      if (!fired && ac && ac.state !== "running") {
        const pendingResume = resumeAttempt?.promise || (typeof ac.resume === "function"
          ? Promise.resolve(ac.resume()).then(() => ac.state === "running", () => false)
          : null);
        if (pendingResume && typeof pendingResume.then === "function") {
          pendingResume.then(running => {
            if (running && ringTimer && !muted) playRingBurst();
          }, () => { });
        }
      }
      return fired || !!ringTimer;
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
        stopRinging();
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
      if (kind === "call-start") {
        const first = playTone(440, { duration: 0.13, gain: 0.026, type: "sine", glideTo: 554.37 });
        return playTone(659.25, { delay: 0.09, duration: 0.17, gain: 0.024, type: "triangle" }) || first;
      }
      if (kind === "call-connected") {
        stopRinging();
        const first = playTone(523.25, { duration: 0.11, gain: 0.024, type: "sine" });
        return playTone(783.99, { delay: 0.07, duration: 0.18, gain: 0.022, type: "triangle" }) || first;
      }
      if (kind === "call-end") {
        stopRinging();
        const first = playTone(523.25, { duration: 0.13, gain: 0.024, type: "sine", glideTo: 415.3 });
        return playTone(329.63, { delay: 0.09, duration: 0.18, gain: 0.022, type: "sine" }) || first;
      }
      if (kind === "mute") {
        return playTone(370, { duration: 0.08, gain: 0.022, type: "sine", glideTo: 261.63 });
      }
      if (kind === "unmute") {
        return playTone(329.63, { duration: 0.09, gain: 0.024, type: "sine", glideTo: 493.88 });
      }
      if (kind === "resume") {
        return playTone(392, { duration: 0.11, gain: 0.024, type: "sine", glideTo: 523.25 });
      }
      if (kind === "provider-switch") {
        const first = playTone(493.88, { duration: 0.11, gain: 0.024, type: "sine", glideTo: 587.33 });
        return playTone(659.25, { delay: 0.09, duration: 0.16, gain: 0.024, type: "triangle" }) || first;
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
      stopRinging();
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
        ? win.setTimeout(() => { try { ctrl.abort(); } catch { } }, 50000)
        : null;
      activeFetchTimer = fetchTimer;
      try {
        const apiOrigin = String((win.GMS_CONFIG && win.GMS_CONFIG.api) || "").replace(/\/+$/, "");
        // Seslendirme Gemini ile: kullanıcı kendi Gemini hesabını seçtiyse o, aksi halde Gitmapp hesabı.
        const chosen = opts.provider ?? win.__gmConversation?.getContext?.()?.provider ?? "gitmapp";
        const provider = chosen === "gemini" ? "gemini" : "gitmapp";
        const tok = readAuthToken(opts);
        if (provider === "gemini" && !tok) return false;
        const headers = { "Content-Type": "application/json" };
        if (tok) headers.Authorization = "Bearer " + tok;
        const res = await win.fetch(apiOrigin + "/api/ai/tts", {
          method: "POST",
          headers,
          body: JSON.stringify({ text: clean.slice(0, 1100), provider, acceptWav: true, voice: opts.voice || undefined }),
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
          if (await speakViaCloud(clean, opts, gen)) return "cloud";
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

    // Legacy callers receive an explicit unavailable result; only the shared
    // OpenAI Realtime transport may acquire speech for a new conversation.
    function createRecognizer({ onError } = {}) {
      return { supported: false, active: false, starting: false,
        start() { onError?.("Ses girişi için Gemini 4 Live sesli görüşmesini başlat."); return false; },
        stop() {}, abort() {} };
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
      if (muted) { stopRinging(); stopSpeaking(); }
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
      timeGreeting,
      startRinging,
      stopRinging,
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
