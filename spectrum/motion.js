/* One delegated pointer listener and at most one render per frame. No iframe access. */
(function (root) {
  "use strict";
  if (root.GitmappMotion) return;
  const doc = root.document;
  const reduced = root.matchMedia("(prefers-reduced-motion: reduce)");
  const fine = root.matchMedia("(hover: hover) and (pointer: fine)");
  let frame = null, pending = null, active = null, destroyed = false;
  const enabled = () => !destroyed && !reduced.matches && fine.matches && !doc.hidden;
  function clear() {
    if (frame !== null) root.cancelAnimationFrame(frame);
    frame = pending = null;
    if (active) {
      active.style.removeProperty("--spectrum-pointer-x");
      active.style.removeProperty("--spectrum-pointer-y");
      active.removeAttribute("data-spectrum-pointer");
      active = null;
    }
  }
  function render() {
    frame = null;
    if (!enabled() || !pending?.element.isConnected) { clear(); return; }
    const { element, x, y } = pending;
    if (active !== element) { clear(); active = element; }
    const box = element.getBoundingClientRect();
    if (box.width <= 0 || box.height <= 0) { clear(); return; }
    element.style.setProperty("--spectrum-pointer-x", Math.max(0, Math.min(100, (x - box.left) / box.width * 100)).toFixed(2) + "%");
    element.style.setProperty("--spectrum-pointer-y", Math.max(0, Math.min(100, (y - box.top) / box.height * 100)).toFixed(2) + "%");
    element.setAttribute("data-spectrum-pointer", "");
    pending = null;
  }
  function move(event) {
    if (!enabled() || event.pointerType !== "mouse") { clear(); return; }
    const element = event.target?.closest?.("[data-spectrum-light]");
    if (!element) { clear(); return; }
    pending = { element, x: event.clientX, y: event.clientY };
    if (frame === null) frame = root.requestAnimationFrame(render);
  }
  function state() { clear(); doc.documentElement.dataset.spectrumMotion = enabled() ? "full" : "reduced"; }
  doc.addEventListener("pointermove", move, { passive: true });
  doc.addEventListener("pointerleave", clear);
  doc.addEventListener("visibilitychange", state);
  root.addEventListener("blur", clear);
  root.addEventListener("scroll", clear, true);
  reduced.addEventListener("change", state);
  fine.addEventListener("change", state);
  root.GitmappMotion = {
    clear,
    destroy() {
      destroyed = true; clear();
      doc.removeEventListener("pointermove", move);
      doc.removeEventListener("pointerleave", clear);
      doc.removeEventListener("visibilitychange", state);
      root.removeEventListener("blur", clear);
      root.removeEventListener("scroll", clear, true);
      reduced.removeEventListener("change", state);
      fine.removeEventListener("change", state);
      delete doc.documentElement.dataset.spectrumMotion;
      delete root.GitmappMotion;
    }
  };
  state();
})(window);
