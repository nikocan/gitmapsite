/* Çalışma alanı görünümü. İlk boyama için head içinde, defer/async olmadan yüklenir. */
(function (root) {
  "use strict";
  const document = root.document, element = document?.documentElement;
  if (!element) return;
  if (root.GitmappAppearance) { root.GitmappAppearance.refresh(); return; }
  const key = "gms_workspaceAppearance", versionKey = "gms_workspaceAppearanceVersion", explicitKey = "gms_workspaceAppearanceExplicit";
  const normalize = value => value === "light" || value === "dark" || value === "system" ? value : "dark";
  const decode = value => { try { return JSON.parse(value); } catch (_) { return value; } };
  let media = null;
  try { media = root.matchMedia?.("(prefers-color-scheme: dark)") || null; } catch (_) {}
  const resolve = (value, dark = !!media?.matches) => normalize(value) === "system" ? (dark ? "dark" : "light") : normalize(value);
  let preference = "dark", migrated = false, explicit = false;
  try {
    const storage = root.localStorage;
    preference = normalize(decode(storage.getItem(key)));
    migrated = ["2", "3"].includes(storage.getItem(versionKey));
    explicit = migrated && storage.getItem(explicitKey) !== "false";
  } catch (_) {}
  function persist() {
    try {
      const storage = root.localStorage;
      storage.setItem(key, JSON.stringify(preference));
      storage.setItem(versionKey, "3");
      storage.setItem(explicitKey, String(explicit));
    } catch (_) { /* Depolama kapalı olsa da seçim bu oturumda uygulanır. */ }
  }
  // Gece mavisi yeni başlangıç görünümüdür. V2 ile açıkça seçilmiş
  // Sistem/Açık/Koyu korunur; eski işaretsiz varsayılan kayıt Koyu olur.
  if (!migrated) { preference = "dark"; persist(); }
  const SAHNE_VALUES = ["developer", "assistant", "playful"];
  const BG_VALUES = ["sade", "canli", "enerjik", "izgara", "eglenceli"];
  const ACCENT_VALUES = ["sapphire", "emerald", "amber", "terracotta", "indigo"];
  const normalizeSahne = v => SAHNE_VALUES.includes(v) ? v : "developer";
  const normalizeBg = v => BG_VALUES.includes(v) ? v : "canli";
  const normalizeAccent = v => ACCENT_VALUES.includes(v) ? v : "sapphire";
  let sahne = "developer", shellBg = "canli", shellAccent = "sapphire";
  try {
    const storage = root.localStorage;
    sahne = normalizeSahne(decode(storage.getItem("gm:sahne")));
    shellBg = normalizeBg(decode(storage.getItem("gm:shellBg")));
    shellAccent = normalizeAccent(decode(storage.getItem("gm:shellAccent")));
  } catch (_) {}
  const listeners = new Set();
  let resolved, publishedPreference, destroyed = false;
  const snapshot = () => ({ preference, resolved });
  function applyShellSurface() {
    if (destroyed) return;
    element.setAttribute("data-gitmapp-sahne", sahne);
    element.setAttribute("data-shell-bg", shellBg);
    element.setAttribute("data-shell-accent", shellAccent);
  }
  function refresh() {
    if (destroyed) return;
    const next = resolve(preference), changed = next !== resolved || preference !== publishedPreference;
    resolved = next; publishedPreference = preference;
    element.setAttribute("data-appearance", resolved);
    element.setAttribute("data-appearance-preference", preference);
    element.setAttribute("data-appearance-explicit", String(explicit));
    element.style.colorScheme = resolved;
    document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", resolved);
    // Spectrum dinleyicisi önce data-spectrum değerini günceller. Aksi halde Safari önceki temanın rengini alır.
    if (changed) listeners.forEach(listener => listener(snapshot()));
    // Renk kopyalanmaz: CSS hazır olduğunda etkin tasarım sistemi token'ı kullanılır.
    const color = root.getComputedStyle?.(element).getPropertyValue("--workspace-bg").trim() || (resolved === "light" ? "#f2f6fb" : "#080f20");
    if (color) {
      const metas = document.querySelectorAll ? document.querySelectorAll('meta[name="theme-color"]') : [document.querySelector('meta[name="theme-color"]')].filter(Boolean);
      metas.forEach(meta => meta.setAttribute("content", color));
    }
  }
  function onSystemChange() { if (preference === "system") refresh(); }
  function onStorage(event) {
    if (event.key === "gm:sahne" || event.key === "gm:shellBg" || event.key === "gm:shellAccent") {
      try { if (event.storageArea && event.storageArea !== root.localStorage) return; } catch (_) { return; }
      if (event.key === "gm:sahne") sahne = normalizeSahne(decode(event.newValue));
      if (event.key === "gm:shellBg") shellBg = normalizeBg(decode(event.newValue));
      if (event.key === "gm:shellAccent") shellAccent = normalizeAccent(decode(event.newValue));
      applyShellSurface();
      return;
    }
    if (event.key !== key && event.key !== explicitKey && event.key !== null) return;
    try { if (event.storageArea && event.storageArea !== root.localStorage) return; } catch (_) { return; }
    if (event.key !== explicitKey) preference = event.key === null ? "dark" : normalize(decode(event.newValue));
    if (event.key === explicitKey) explicit = event.newValue !== "false";
    else if (event.key === null) {
      explicit = false;
      sahne = "developer"; shellBg = "canli"; shellAccent = "sapphire";
      applyShellSurface();
    }
    refresh();
  }
  const modern = typeof media?.addEventListener === "function";
  if (modern) media.addEventListener("change", onSystemChange);
  else media?.addListener?.(onSystemChange);
  root.addEventListener("storage", onStorage);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, { once: true });
  if (document.readyState !== "complete") root.addEventListener("load", refresh, { once: true });
  const api = {
    normalize, resolve,
    getPreference: () => preference,
    getResolved: () => resolved,
    setPreference(value) { preference = normalize(value); explicit = true; persist(); refresh(); return preference; },
    subscribe(listener) {
      listeners.add(listener); listener(snapshot());
      return () => listeners.delete(listener);
    },
    refresh,
    destroy() {
      destroyed = true;
      if (modern) media.removeEventListener("change", onSystemChange);
      else media?.removeListener?.(onSystemChange);
      root.removeEventListener("storage", onStorage);
      document.removeEventListener("DOMContentLoaded", refresh);
      root.removeEventListener("load", refresh);
      listeners.clear();
      if (root.GitmappAppearance === api) delete root.GitmappAppearance;
    }
  };
  root.GitmappAppearance = api;
  applyShellSurface();
  refresh();
})(typeof window === "undefined" ? globalThis : window);
