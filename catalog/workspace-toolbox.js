/* Workspace preferences are local to an account and mode. Tool actions belong to the host. */
window.GM_WORKSPACE_TOOLBOX = function ({ React, ReactDOM, html, Icon, LS, track }) {
  const { useState, useRef, useEffect, useLayoutEffect } = React;
  const shelfLabels = { box: "Kutuda", top: "Üst satırda", bottom: "Alt satırda" };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function StudioResizer({ label, controls, value, min, max, step, atPointer, onChange, onFinish, hidden, className = "studio-resizer" }) {
    const pointer = useRef(null);
    function resize(event) {
      const next = atPointer(event.clientX);
      if (Number.isFinite(next)) onChange(clamp(Math.round(next), min, max));
    }
    function keyboard(event) {
      const values = { ArrowLeft: value + step, ArrowRight: value - step, Home: min, End: max };
      if (!Object.hasOwn(values, event.key)) return;
      event.preventDefault();
      onChange(clamp(values[event.key], min, max));
    }
    return html`<div role="separator" class=${className} hidden=${hidden} tabIndex="0"
      aria-orientation="vertical" aria-label=${label} aria-controls=${controls}
      aria-valuenow=${value} aria-valuemin=${min} aria-valuemax=${max} onKeyDown=${keyboard}
      onPointerDown=${event => {
        if (!event.isPrimary || event.button !== 0) return;
        pointer.current = event.pointerId;
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault(); resize(event);
      }}
      onPointerMove=${event => { if (pointer.current === event.pointerId) resize(event); }}
      onPointerUp=${event => {
        if (pointer.current !== event.pointerId) return;
        pointer.current = null; onFinish?.();
      }}
      onLostPointerCapture=${() => { pointer.current = null; }}
      onPointerCancel=${() => { pointer.current = null; }}><span></span></div>`;
  }

  function WorkspaceToolbox({ preference, tools, onAction, design }) {
    const labels = design ? { box: "Kutuda", dock: "Hızlı erişimde" } : shelfLabels;
    const [saved] = useState(() => LS.get(preference, {}) || {});
    const [pins, setPins] = useState(() => Object.fromEntries(Object.entries(saved.pins ?? saved)
      .filter(([,zone]) => zone === "top" || zone === "bottom" || (design && zone === "dock"))
      .map(([id,zone]) => [id, design ? "dock" : zone])));
    const [pinned, setPinned] = useState(saved.pinned === true);
    const [open, setOpen] = useState(saved.pinned === true && saved.open === true);
    const [width, setWidth] = useState(Number.isFinite(saved.width) ? clamp(saved.width,244,520) : 320);
    const [dragging, setDragging] = useState(false);
    const top = useRef(null), bottom = useRef(null), panel = useRef(null), trigger = useRef(null);
    const draggedShortcut = useRef(null);
    const gesture = useRef(null), focusAfterMove = useRef(null);
    const [shell, setShell] = useState(null);
    useLayoutEffect(() => { setShell(top.current.closest(".work-shell")); }, []);
    useLayoutEffect(() => {
      if (!shell) return;
      shell.style.setProperty("--toolbox-width", width + "px");
      return () => shell.style.removeProperty("--toolbox-width");
    }, [shell, width]);
    // Coalesce pointer moves. Flush on unmount, mode switches and navigation.
    const latest = useRef(null);
    useLayoutEffect(() => {
      latest.current = { pins, width, pinned, open: pinned && open };
      const timer = setTimeout(() => LS.set(preference, latest.current), 180);
      return () => clearTimeout(timer);
    }, [preference, pins, width, pinned, open]);
    useLayoutEffect(() => {
      const flush = () => LS.set(preference, latest.current);
      window.addEventListener("pagehide", flush);
      return () => { window.removeEventListener("pagehide", flush); flush(); };
    }, [preference]);
    const close = () => { setOpen(false); trigger.current?.focus({ preventScroll: true }); };
    const toggle = () => open ? close() : setOpen(true);
    useLayoutEffect(() => {
      if (!open || !shell) return;
      panel.current.querySelector(".tb-close").focus({ preventScroll: true });
    }, [open, shell]);
    useEffect(() => {
      function key(event) {
        if (event.defaultPrevented || event.repeat || event.isComposing || document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')) return;
        if (event.altKey && event.shiftKey && event.code === "KeyB") {
          event.preventDefault(); toggle();
        } else if (event.key === "Escape" && open && panel.current?.contains(event.target)) {
          event.preventDefault(); close();
        }
      }
      window.addEventListener("keydown", key);
      return () => window.removeEventListener("keydown", key);
    }, [open]);

    function place(id, zone, restoreFocus = false) {
      if (!Object.hasOwn(labels, zone)) return;
      if (restoreFocus) focusAfterMove.current = id;
      setPins(current => {
        const next = { ...current };
        if (zone === "box") delete next[id]; else next[id] = zone;
        return next;
      });
      track("navigation_menu", { query: "toolbox:" + zone });
    }
    useLayoutEffect(() => {
      const id = focusAfterMove.current;
      if (!id) return;
      focusAfterMove.current = null;
      const item = shell?.querySelector('[data-tool="' + CSS.escape(id) + '"] select');
      (item?.closest('[aria-hidden="true"]') ? trigger.current : item)?.focus({ preventScroll: true });
    }, [pins, shell]);
    function start(event, id) {
      if (!event.isPrimary || event.button !== 0 || gesture.current) return;
      draggedShortcut.current = null;
      event.currentTarget.setPointerCapture(event.pointerId);
      gesture.current = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    }
    function move(event) {
      const drag = gesture.current;
      if (!drag || event.pointerId !== drag.pointer || drag.active) return;
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 5) {
        drag.active = true; setDragging(true);
      }
    }
    function finish(event, cancelled) {
      const drag = gesture.current;
      if (!drag || event.pointerId !== drag.pointer) return;
      gesture.current = null;
      if (!cancelled && drag.active) {
        if (event.currentTarget.classList.contains("tb-shortcut")) draggedShortcut.current = drag.id;
        const hit = ref => {
          const rect = ref.current?.getBoundingClientRect();
          return rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
        };
        if ((open && hit(panel)) || hit(trigger)) place(drag.id, "box");
        else if (hit(top)) place(drag.id, design ? "dock" : "top");
        else if (hit(bottom)) place(drag.id, "bottom");
      }
      setDragging(false);
    }

    function shelf(zone, all = false) {
      return tools.filter(([id]) => all || (pins[id] || "box") === zone).map(([id, name, symbol, disabled]) => html`
        <div key=${id} class="tb-item" data-tool=${id}>
          <span class="tb-grip" title=${name + " aracını taşı"} aria-hidden="true"
            onPointerDown=${e => start(e,id)} onPointerMove=${move}
            onPointerUp=${e => finish(e,false)} onPointerCancel=${e => finish(e,true)}
            onLostPointerCapture=${e => finish(e,true)}>⠿</span>
          <button type="button" class="tb-action" disabled=${disabled} onClick=${() => {
            if (open && !pinned) close();
            onAction(id);
          }}><${Icon} n=${symbol} s=${16}/><span>${name}</span></button>
          <select aria-label=${name + " konumu"} value=${pins[id] || "box"} onChange=${e => place(id,e.target.value,true)}>
            ${Object.entries(labels).map(([key,label]) => html`<option key=${key} value=${key}>${label}</option>`)}
          </select></div>`);
    }
    const dock = design && html`<div role="group" aria-label="Tasarım hızlı erişimi"
      class=${"tb-shelf tb-dock" + (dragging ? " tb-target" : "")} ref=${top}>
      <button type="button" class="tb-toggle" ref=${trigger} aria-label="Araç kutusu" title="Araç kutusu (Alt+Shift+B)"
        aria-expanded=${open} aria-controls="workspace-toolbox" onClick=${toggle}><${Icon} n="briefcase" s=${21}/></button>
      ${tools.filter(([id]) => pins[id] === "dock").map(([id,name,symbol,disabled]) => html`
        <button type="button" key=${id} class="tb-shortcut" aria-label=${name} title=${name} disabled=${disabled}
          onPointerDown=${e => start(e,id)} onPointerMove=${move}
          onPointerUp=${e => finish(e,false)} onPointerCancel=${e => finish(e,true)}
          onLostPointerCapture=${e => finish(e,true)}
          onClick=${e => {
            if (e.detail && draggedShortcut.current === id) { draggedShortcut.current = null; return; }
            if (open && !pinned) close();
            onAction(id);
          }}><${Icon} n=${symbol} s=${21}/></button>`)}
    </div>`;
    return html`<${React.Fragment}>
      ${design ? dock : html`<${React.Fragment}><div role="group" aria-label="Üst araç satırı" class=${"tb-shelf tb-top" + (dragging ? " tb-target" : "")} ref=${top}>
        ${shelf("top")}${dragging && html`<small>Üste bırak</small>`}
        <button type="button" class="tb-toggle" ref=${trigger} aria-expanded=${open} aria-controls="workspace-toolbox"
          title="Araç kutusu (Alt+Shift+B)" onClick=${toggle}><${Icon} n="panelR" s=${17}/>Araç kutusu</button>
      </div>
      <div role="group" aria-label="Alt araç satırı" class=${"tb-shelf tb-bottom" + (dragging ? " tb-target" : "")} ref=${bottom}>${shelf("bottom")}${dragging && html`<small>Alta bırak</small>`}</div>
      <//>`}
      ${shell && ReactDOM.createPortal(html`<aside id="workspace-toolbox" ref=${panel} class=${design ? "tb-panel tb-design-panel" : "tb-panel"}
        inert=${open ? undefined : ""} aria-hidden=${!open} data-open=${open} data-pinned=${pinned} aria-label="Araç kutusu">
        <header><strong>Araç kutusu</strong>
          <button type="button" title="Paneli sabitle" aria-label="Paneli sabitle" aria-pressed=${pinned} onClick=${() => setPinned(!pinned)}><${Icon} n="pin" s=${17}/></button>
          <button type="button" title="Panel genişliğini değiştir" aria-label="Panel genişliğini değiştir" onClick=${() => setWidth(width >= 400 ? 280 : 440)}><${Icon} n="expand" s=${16}/></button>
          <button type="button" class="tb-close" aria-label="Araç kutusunu kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></header>
        <div class="tb-body">${shelf("box", design)}${!design && tools.every(([id]) => pins[id]) && html`<p>Araçları geri almak için buraya bırak.</p>`}</div>
        <${StudioResizer} className="tb-resize" label="Araç kutusu genişliği" controls="workspace-toolbox"
          min=${244} max=${520} step=${16} value=${width} onChange=${setWidth}
          atPointer=${x => panel.current.getBoundingClientRect().right - x}/>
      </aside>`, shell)}
      ${dragging && shell && ReactDOM.createPortal(html`<div class="tb-drag-shield" aria-hidden="true"></div>`,shell)}
    <//>`;
  }
  return { WorkspaceToolbox, StudioResizer };
};
