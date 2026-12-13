(function (root) {
  "use strict";

  // A stopped call owns no callbacks. Delayed reconnects and replies carry this lease.
  function createGate(clock = root) {
    let generation = 0, active = false;
    const timers = new Set();
    const clear = () => { for (const timer of timers) clock.clearTimeout(timer); timers.clear(); };
    return {
      get token() { return generation; },
      get active() { return active; },
      begin() { if (!active) { clear(); generation++; active = true; } return generation; },
      end() { active = false; generation++; clear(); },
      valid(token) { return active && token === generation; },
      schedule(fn, delay, token = generation) {
        if (!active || token !== generation) return null;
        const timer = clock.setTimeout(() => {
          timers.delete(timer);
          if (active && token === generation) fn();
        }, delay);
        timers.add(timer);
        return timer;
      }
    };
  }

  function createBrowserConversation({ audio, onText, onDraft, onState, onError, visible = () => !root.document?.hidden, clock = root }) {
    const gate = createGate(clock);
    let recognizer = null, retry = 0, processing = false, timer = null, listening = false, attempt = 0;
    const clear = () => { if (timer !== null) clock.clearTimeout(timer); timer = null; };
    const state = value => { listening = value === "listening"; onState?.(value); };
    const stop = (next = "closed") => {
      gate.end(); attempt++; clear(); processing = false; listening = false;
      const old = recognizer; recognizer = null;
      old?.abort?.();
      state(next);
    };
    const fail = (message, code) => {
      stop("error");
      onError?.(message || "Ses bağlantısı durdu. Başlat düğmesiyle yeniden deneyebilirsin.", code);
    };
    const schedule = (delay, token) => {
      clear();
      timer = clock.setTimeout(() => {
        timer = null;
        if (gate.valid(token) && !processing && visible()) listen(token);
      }, delay);
    };
    const recover = (message, code, token) => {
      if (!gate.valid(token) || processing) return;
      clear();
      if (["not-allowed", "service-not-allowed", "audio-capture", "language-not-supported"].includes(code) || retry >= 2) {
        fail(message, code); return;
      }
      retry++;
      state("recovering");
      schedule(600 * retry, token);
    };
    const listen = token => {
      if (!gate.valid(token) || processing || !visible()) return;
      const currentAttempt = ++attempt;
      const valid = () => gate.valid(token) && currentAttempt === attempt;
      recognizer?.abort?.();
      let delivered = false, terminalError = false;
      state("starting");
      recognizer = audio?.createRecognizer?.({
        lang: "tr-TR", continuous: false, interimResults: true,
        onState: active => {
          if (!valid() || processing || terminalError) return;
          if (active) state("listening");
          else if (!delivered) {
            clear(); state("recovering");
            // Native onend may precede onFinal in the same task.
            timer = clock.setTimeout(() => {
              timer = null;
              if (valid() && !delivered && !processing) recover("Ses algılanmadı. Başlat ile yeniden deneyebilirsin.", "no-speech", token);
            }, 100);
          }
        },
        onResult: result => {
          if (!valid() || processing || terminalError) return;
          if (result.text) onDraft?.(result.text);
        },
        onFinal: async text => {
          if (!valid() || processing || delivered || terminalError || !String(text || "").trim()) return;
          delivered = true; processing = true; retry = 0; clear();
          recognizer?.abort?.();
          state("thinking");
          try { await onText(String(text).trim()); }
          catch (error) { if (gate.valid(token)) { fail(error?.message); return; } }
          finally { if (gate.valid(token)) processing = false; }
          if (gate.valid(token) && visible()) schedule(450, token);
        },
        onError: (message, code) => {
          if (!valid() || processing || terminalError) return;
          terminalError = true;
          recover(message, code, token);
        }
      });
      if (!recognizer?.supported) return fail("Bu tarayıcı ses girişini desteklemiyor. Yazarak devam edebilirsin.", "unsupported");
      if (!recognizer.start() && gate.valid(token) && !terminalError) fail("Mikrofon açılamadı. Yeniden başlatabilirsin.");
    };
    return {
      get active() { return gate.active; },
      get listening() { return listening; },
      start() {
        if (gate.active) return false;
        retry = 0; processing = false; audio?.unlock?.();
        listen(gate.begin());
        return gate.active;
      },
      stop,
      pause() { stop("paused"); }
    };
  }
  root.GitmappDotSession = { createGate, createBrowserConversation };
})(typeof window !== "undefined" ? window : globalThis);
