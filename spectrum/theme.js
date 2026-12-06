/* Spectrum shell API. Existing appearance storage remains the single source of truth. */
(function (root) {
  "use strict";
  if (root.GitmappSpectrum) return;
  const listeners = new Set();
  const appearance = root.GitmappAppearance;
  const snapshot = () => ({ preference: appearance.getPreference(), resolved: appearance.getResolved() });
  const off = appearance.subscribe(state => {
    root.document.documentElement.dataset.spectrum = state.resolved;
    listeners.forEach(fn => fn({ ...state }));
  });
  const api = {
    version: 1,
    getTheme: snapshot,
    setTheme: value => appearance.setPreference(value),
    subscribe(fn) { listeners.add(fn); fn(snapshot()); return () => listeners.delete(fn); },
    destroy() { off(); listeners.clear(); delete root.document.documentElement.dataset.spectrum; delete root.GitmappSpectrum; }
  };
  root.GitmappSpectrum = api;
})(window);
