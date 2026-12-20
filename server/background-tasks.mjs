// Merkezi arka plan zamanlayıcısı ve düzgün kapanış (graceful shutdown) yöneticisi (v9.52.11)
// Sıfır dış bağımlılık; tüm zamanlayıcılar unref() edilir ve üst üste çalışmayı engeller.

export function createTaskRegistry({ clock = Date.now } = {}) {
  const tasks = new Map();
  const stops = [];

  function schedule({ name, intervalMs, initialDelayMs = 0, fn, onError = null }) {
    const ms = Number(intervalMs);
    if (!name || typeof name !== "string") throw new Error("Görev adı gerekli.");
    if (!Number.isFinite(ms) || ms <= 0) throw new Error(`Geçersiz aralık: ${name}`);
    if (typeof fn !== "function") throw new Error(`Geçersiz görev işlevi: ${name}`);

    const state = {
      name,
      active: true,
      running: false,
      runs: 0,
      skipped: 0,
      errors: 0,
      lastRunAt: null,
      lastError: null,
    };
    let delayHandle = null;
    let intervalHandle = null;

    async function run() {
      if (!state.active) return;
      if (state.running) {
        state.skipped += 1;
        return;
      }
      state.running = true;
      state.runs += 1;
      state.lastRunAt = clock();
      try {
        await fn();
      } catch (err) {
        state.errors += 1;
        state.lastError = String(err?.message || err).slice(0, 200);
        if (typeof onError === "function") {
          try { onError(err); } catch { }
        }
      } finally {
        state.running = false;
      }
    }

    const delay = Number(initialDelayMs) || 0;
    if (delay > 0) {
      delayHandle = setTimeout(() => {
        delayHandle = null;
        void run();
      }, delay);
      delayHandle.unref?.();
    }

    intervalHandle = setInterval(() => {
      void run();
    }, ms);
    intervalHandle.unref?.();

    const stop = () => {
      if (!state.active) return;
      state.active = false;
      if (delayHandle) { clearTimeout(delayHandle); delayHandle = null; }
      if (intervalHandle) { clearInterval(intervalHandle); intervalHandle = null; }
    };

    tasks.set(name, { state, stop });
    return stop;
  }

  function registerStop(name, stopFn) {
    if (typeof stopFn !== "function") return () => {};
    const entry = { name: String(name || "stop"), stop: stopFn, stopped: false };
    stops.push(entry);
    return () => {
      if (entry.stopped) return;
      entry.stopped = true;
      try { entry.stop(); } catch { }
    };
  }

  function status() {
    const out = [];
    for (const { state } of tasks.values()) out.push({ ...state });
    return out;
  }

  function closeAll() {
    for (const { stop } of tasks.values()) {
      try { stop(); } catch { }
    }
    for (const entry of stops) {
      if (entry.stopped) continue;
      entry.stopped = true;
      try { entry.stop(); } catch { }
    }
  }

  return { schedule, registerStop, status, closeAll };
}
