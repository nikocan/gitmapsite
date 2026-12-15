(() => {
  "use strict";

  const STORAGE_KEY = "gm.wakeword.v1";

  function foldTurkish(text) {
    return String(text || "")
      .replace(/İ/g, "i")
      .replace(/I/g, "ı")
      .toLowerCase()
      .replace(/ç/g, "c")
      .replace(/ğ/g, "g")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ş/g, "s")
      .replace(/ü/g, "u")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function cleanCommandTail(str) {
    return String(str || "")
      .replace(/^[\s,.:;!?–—-]+/, "")
      .trim();
  }

  /**
   * Parses a spoken Turkish/English transcript for explicit Dot or Git wake phrases.
   * Deliberately avoids false positives on normal Turkish verb usage such as "ana sayfaya git".
   * @param {string} transcript
   * @returns {{ target: "dot" | "git", command: string, phrase: string, raw: string } | null}
   */
  function parseWakePhrase(transcript) {
    const raw = String(transcript || "").replace(/\s+/g, " ").trim();
    if (!raw || raw.length > 500) return null;

    // Build an index-aligned ASCII-folded lowercase view so substring command slicing stays exact.
    // Replace multi-char combining accents cleanly char-by-char.
    let folded = "";
    const idxMap = [];
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      let f = ch;
      if (ch === "İ" || ch === "I" || ch === "ı") f = "i";
      else if (ch === "Ç" || ch === "ç") f = "c";
      else if (ch === "Ğ" || ch === "ğ") f = "g";
      else if (ch === "Ö" || ch === "ö") f = "o";
      else if (ch === "Ş" || ch === "ş") f = "s";
      else if (ch === "Ü" || ch === "ü") f = "u";
      else f = ch.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (!f) continue;
      for (let j = 0; j < f.length; j++) {
        folded += f[j];
        idxMap.push(i);
      }
    }

    const candidates = [];

    // 1) Explicit wake prefix + alias: "hey dot", "hey git", "merhaba git", "selam dot", etc.
    const prefixRe = /(?:^|[\s,!.?;:]+)((?:hey|ey|ok|okay|merhaba|selam|alo)\s+(?:oti|dot|dat|dod|dott|git|gid|gitmapp|gitmap))(?=$|[\s,!.?;:]+)/g;
    let m;
    while ((m = prefixRe.exec(folded)) !== null) {
      const fullEnd = m.index + m[0].length;
      const phraseStart = folded.indexOf(m[1], m.index);
      const token = m[1].split(/\s+/).pop();
      const target = token.startsWith("git") || token === "gid" ? "git" : "dot";
      const origStart = idxMap[phraseStart] ?? 0;
      const origEnd = (idxMap[fullEnd - 1] ?? raw.length - 1) + 1;
      candidates.push({
        index: phraseStart,
        target,
        phrase: raw.slice(origStart, origEnd).trim(),
        command: cleanCommandTail(raw.slice(origEnd))
      });
    }

    // 2) Utterance-start command form: "dot açıl", "git dinle", "gitmapp açıl", "asistan dinle", etc.
    const startCmdRe = /^\s*(oti|dot|dat|dod|dott|git|gitmapp|gitmap|asistan)\s+(acil|dinle|basla|gel|hazir|devreye\s+gir|koordinasyon|yonetim)(?=$|[\s,!.?;:]+)/;
    const sm = startCmdRe.exec(folded);
    if (sm) {
      const target = sm[1] === "git" ? "git" : "dot";
      const matchStart = folded.indexOf(sm[1], sm.index);
      const matchEnd = sm.index + sm[0].length;
      const origStart = idxMap[matchStart] ?? 0;
      const origEnd = (idxMap[matchEnd - 1] ?? raw.length - 1) + 1;
      candidates.push({
        index: matchStart,
        target,
        phrase: raw.slice(origStart, origEnd).trim(),
        command: cleanCommandTail(raw.slice(origEnd))
      });
    }

    if (!candidates.length) return null;
    candidates.sort((a, b) => a.index - b.index);
    const best = candidates[0];
    return {
      target: best.target,
      command: best.command,
      phrase: best.phrase,
      raw
    };
  }

  function createWakeController(options = {}) {
    const win = typeof window !== "undefined" ? window : null;
    const doc = typeof document !== "undefined" ? document : null;
    const SpeechRec = win ? (win.SpeechRecognition || win.webkitSpeechRecognition) : null;
    const storageKey = options.storageKey || STORAGE_KEY;
    const cooldownMs = Math.max(500, Number(options.cooldownMs) || 1800);
    const maxRetries = Math.max(1, Number(options.maxRetries) || 6);

    const readStoredEnabled = () => {
      try {
        return win?.localStorage?.getItem(storageKey) === "1";
      } catch {
        return false;
      }
    };

    let enabled = readStoredEnabled();
    let active = false;
    let recognition = null;
    let restartTimer = null;
    let errCount = 0;
    let lastWakeAt = 0;
    let lastWakeKey = "";
    let destroyed = false;
    let lastError = "";
    const pauseReasons = new Set();
    const busySources = new Set();

    const notify = () => {
      try {
        options.onStateChange?.(getState());
      } catch {}
    };

    const getState = () => ({
      supported: !!SpeechRec,
      enabled,
      active,
      paused: pauseReasons.size > 0,
      pauseReasons: [...pauseReasons],
      error: lastError
    });

    const clearRestartTimer = () => {
      if (restartTimer) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
    };

    const stopRecognition = () => {
      clearRestartTimer();
      const rec = recognition;
      recognition = null;
      active = false;
      if (rec) {
        try { rec.onresult = null; rec.onerror = null; rec.onend = null; } catch {}
        try { rec.abort(); } catch { try { rec.stop(); } catch {} }
      }
    };

    const scheduleRestart = (delayMs) => {
      clearRestartTimer();
      if (destroyed || !enabled || pauseReasons.size > 0 || !SpeechRec) return;
      restartTimer = setTimeout(() => {
        restartTimer = null;
        startRecognition();
      }, delayMs);
    };

    const startRecognition = () => {
      if (destroyed || !SpeechRec || !enabled || pauseReasons.size > 0) {
        stopRecognition();
        notify();
        return false;
      }
      if (doc?.hidden) {
        pauseReasons.add("hidden");
        stopRecognition();
        notify();
        return false;
      }
      if (recognition) return true;
      clearRestartTimer();
      try {
        const rec = new SpeechRec();
        rec.lang = options.lang || "tr-TR";
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 3;
        recognition = rec;

        rec.onstart = () => {
          if (recognition !== rec) return;
          active = true;
          lastError = "";
          errCount = 0;
          notify();
        };

        rec.onresult = (event) => {
          if (recognition !== rec || destroyed) return;
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            for (let a = 0; a < res.length; a++) {
              const text = res[a]?.transcript || "";
              const hit = parseWakePhrase(text);
              if (!hit) continue;
              // Require either final result or an explicit non-empty wake phrase cleanly recognized
              const now = Date.now();
              const dedupKey = hit.target + ":" + foldTurkish(hit.command.slice(0, 48));
              if (now - lastWakeAt < cooldownMs && (dedupKey === lastWakeKey || !hit.command)) {
                return;
              }
              lastWakeAt = now;
              lastWakeKey = dedupKey;
              pauseReasons.add("wake-handoff");
              stopRecognition();
              notify();
              try {
                options.onWake?.(hit);
              } finally {
                // Keep handoff paused long enough for POST /live-token and mic acquisition to claim busySources.
                setTimeout(() => {
                  pauseReasons.delete("wake-handoff");
                  if (!destroyed && enabled && pauseReasons.size === 0) scheduleRestart(600);
                  else notify();
                }, 2600);
              }
              return;
            }
          }
        };

        rec.onerror = (event) => {
          if (recognition !== rec) return;
          const code = String(event?.error || "");
          if (code === "not-allowed" || code === "service-not-allowed") {
            enabled = false;
            try { win?.localStorage?.setItem(storageKey, "0"); } catch {}
            lastError = "Mikrofon izni kapalı olduğu için uyandırma dinleyicisi durduruldu.";
            stopRecognition();
            options.onError?.(lastError, code);
            notify();
            return;
          }
          if (code === "audio-capture") {
            lastError = "Mikrofon aygıtı kullanılamıyor.";
            stopRecognition();
            options.onError?.(lastError, code);
            notify();
            return;
          }
          if (code === "aborted" || code === "no-speech") {
            return;
          }
          errCount += 1;
          lastError = "Uyandırma dinleyicisi geçici hata aldı (" + (code || "ağ") + ").";
          if (errCount >= maxRetries) {
            stopRecognition();
            options.onError?.(lastError, code);
            notify();
          }
        };

        rec.onend = () => {
          if (recognition !== rec) return;
          recognition = null;
          active = false;
          notify();
          if (!destroyed && enabled && pauseReasons.size === 0 && errCount < maxRetries) {
            const backoff = errCount > 0 ? Math.min(15000, 600 * Math.pow(2, errCount)) : 320;
            scheduleRestart(backoff);
          }
        };

        rec.start();
        return true;
      } catch (err) {
        recognition = null;
        active = false;
        lastError = err?.message || "Sesli uyandırma başlatılamadı.";
        notify();
        return false;
      }
    };

    const pause = (reason = "busy") => {
      if (destroyed) return;
      pauseReasons.add(String(reason));
      stopRecognition();
      notify();
    };

    const resume = (reason = "busy") => {
      if (destroyed) return;
      pauseReasons.delete(String(reason));
      if (enabled && pauseReasons.size === 0) scheduleRestart(260);
      else notify();
    };

    const setEnabled = (next) => {
      if (destroyed) return false;
      const val = !!next;
      if (val && !SpeechRec) {
        lastError = "Bu tarayıcı sürekli Türkçe sesli uyandırmayı desteklemiyor.";
        options.onError?.(lastError, "unsupported");
        notify();
        return false;
      }
      enabled = val;
      lastError = "";
      errCount = 0;
      try { win?.localStorage?.setItem(storageKey, val ? "1" : "0"); } catch {}
      if (val) {
        pauseReasons.delete("manual");
        if (pauseReasons.size === 0) startRecognition();
      } else {
        stopRecognition();
      }
      notify();
      return true;
    };

    const onVisibility = () => {
      if (doc?.hidden) pause("hidden");
      else resume("hidden");
    };
    const handleVoiceBusy = (ev, defaultSrc) => {
      const src = String(ev?.detail?.source || defaultSrc);
      const reason = "voice:" + src;
      if (ev?.detail?.busy) {
        busySources.add(src);
        pause(reason);
      } else {
        busySources.delete(src);
        pauseReasons.delete(reason);
        if (busySources.size === 0) pauseReasons.delete("active-mic");
        resume(reason);
      }
    };
    const onDotBusy = (ev) => handleVoiceBusy(ev, "dot");
    const onGitBusy = (ev) => handleVoiceBusy(ev, "git");
    const onWakePauseNow = () => {
      pause("active-mic");
    };
    const onStopAll = (ev) => {
      if (ev?.detail?.source !== "wake") pause("active-mic");
    };

    if (doc) doc.addEventListener("visibilitychange", onVisibility);
    if (win) {
      win.addEventListener("gm:dot-voice-busy", onDotBusy);
      win.addEventListener("gm:git-voice-busy", onGitBusy);
      win.addEventListener("gm:wake-pause-now", onWakePauseNow);
      win.addEventListener("gm:voice-stop-all", onStopAll);
    }

    if (enabled && SpeechRec && !doc?.hidden) {
      scheduleRestart(400);
    }

    return {
      isSupported: () => !!SpeechRec,
      isEnabled: () => enabled,
      isActive: () => active,
      isPaused: () => pauseReasons.size > 0,
      setEnabled,
      start: () => setEnabled(true),
      stop: () => setEnabled(false),
      pause,
      resume,
      getState,
      destroy: () => {
        destroyed = true;
        stopRecognition();
        if (doc) doc.removeEventListener("visibilitychange", onVisibility);
        if (win) {
          win.removeEventListener("gm:dot-voice-busy", onDotBusy);
          win.removeEventListener("gm:git-voice-busy", onGitBusy);
          win.removeEventListener("gm:wake-pause-now", onWakePauseNow);
          win.removeEventListener("gm:voice-stop-all", onStopAll);
        }
      }
    };
  }

  const exported = {
    STORAGE_KEY,
    foldTurkish,
    parseWakePhrase,
    createWakeController
  };

  if (typeof window !== "undefined") {
    window.GitmappWakeWord = exported;
  }
  if (typeof globalThis !== "undefined") {
    globalThis.GitmappWakeWord = exported;
  }
})();
