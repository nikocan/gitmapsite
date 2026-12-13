/* Workspace preferences are local to an account and mode. Tool actions belong to the host. */
window.GM_WORKSPACE_TOOLBOX = function ({ React, ReactDOM, html, Icon, LS, track }) {
  const { useState, useRef, useEffect, useLayoutEffect } = React;
  const labels = { box: "Kutuda", top: "Üst satırda", bottom: "Alt satırda" };
  const placementIcons = { box: "box", top: "arrowUp", bottom: "arrowDown" };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function StudioResizer({ label, controls, value, min, max, step, atPointer, onChange, onFinish, hidden, className = "studio-resizer" }) {
    const pointer = useRef(null);
    function resize(event) {
      const next = atPointer(event.clientX);
      if (!Number.isFinite(next)) return;
      const snap = window.GitmappLayoutSnap;
      if (snap?.resolveSplitSnap) {
        const res = snap.resolveSplitSnap(next, min + max, min, max);
        onChange(res.value);
        snap.showSnapPill?.(event.clientX, event.clientY, res.label, res.tone);
        return;
      }
      onChange(clamp(Math.round(next), min, max));
    }
    function keyboard(event) {
      const values = { ArrowLeft: value + step, ArrowRight: value - step, Home: min, End: max };
      if (!Object.hasOwn(values, event.key)) return;
      event.preventDefault();
      onChange(clamp(values[event.key], min, max));
    }
    function stopResize(finish) {
      if (pointer.current === null) return;
      pointer.current = null;
      document.querySelector(".app.work-shell")?.classList.remove("ag-resizing-shell");
      window.GitmappGestures?.setGlobalDrag?.(false);
      window.GitmappLayoutSnap?.hideSnapPill?.();
      if (finish) onFinish?.();
    }
    useEffect(() => () => {
      if (pointer.current !== null) {
        pointer.current = null;
        document.querySelector(".app.work-shell")?.classList.remove("ag-resizing-shell");
        window.GitmappGestures?.setGlobalDrag?.(false);
        window.GitmappLayoutSnap?.hideSnapPill?.();
      }
    }, []);
    return html`<div role="separator" class=${className} hidden=${hidden} tabIndex="0"
      aria-orientation="vertical" aria-label=${label} aria-controls=${controls}
      aria-valuenow=${value} aria-valuemin=${min} aria-valuemax=${max} title="Sürükleyerek genişlet · ortada otomatik dengelenir · çift dokunarak sıfırla"
      onKeyDown=${keyboard}
      onDoubleClick=${() => { onChange(clamp(Math.round((min + max) / 2), min, max)); onFinish?.(); }}
      onPointerDown=${event => {
        if (!event.isPrimary || event.button !== 0) return;
        pointer.current = event.pointerId;
        document.querySelector(".app.work-shell")?.classList.add("ag-resizing-shell");
        window.GitmappGestures?.setGlobalDrag?.(true);
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
        event.preventDefault(); resize(event);
      }}
      onPointerMove=${event => { if (pointer.current === event.pointerId) resize(event); }}
      onPointerUp=${event => {
        if (pointer.current !== event.pointerId) return;
        stopResize(true);
      }}
      onLostPointerCapture=${() => stopResize(false)}
      onPointerCancel=${() => stopResize(false)}><span></span></div>`;
  }

  function WorkspaceToolbox({ preference, tools, onAction, embedded, workspaceOpen, onToggleWorkspace, detail }) {
    const [saved] = useState(() => LS.get(preference, {}) || {});
    const [pins, setPins] = useState(() => Object.fromEntries(Object.entries(saved.pins ?? saved).filter(([,zone]) => zone === "top" || zone === "bottom")));
    const [pinned, setPinned] = useState(saved.pinned === true);
    const [open, setOpen] = useState(saved.pinned === true && saved.open === true);
    const [width, setWidth] = useState(Number.isFinite(saved.width) ? clamp(saved.width,244,520) : 320);
    const [dragging, setDragging] = useState(false);
    const [arrange, setArrange] = useState(false);
    const [hosts, setHosts] = useState(() => ({
      toolbar: typeof document !== "undefined" ? document.getElementById("workspace-panel-trigger") : null,
      contents: typeof document !== "undefined" && embedded ? document.getElementById("studio-toolbox-host") : null
    }));
    const top = useRef(null), bottom = useRef(null), panel = useRef(null), trigger = useRef(null);
    const gesture = useRef(null), focusAfterMove = useRef(null);
    const [shell, setShell] = useState(null);
    useLayoutEffect(() => {
      setShell(top.current?.closest?.(".work-shell") || document.querySelector(".app.work-shell") || null);
    }, []);
    useLayoutEffect(() => {
      const syncHosts = () => {
        const toolbar = document.getElementById("workspace-panel-trigger");
        const contents = embedded ? document.getElementById("studio-toolbox-host") : null;
        setHosts(prev => (prev.toolbar === toolbar && prev.contents === contents) ? prev : { toolbar, contents });
      };
      syncHosts();
      if (!embedded) return;
      // Studio mounts #studio-toolbox-host right after App header; re-sync on next frame if needed.
      const raf = requestAnimationFrame(syncHosts);
      return () => cancelAnimationFrame(raf);
    }, [embedded, workspaceOpen]);
    useLayoutEffect(() => {
      if (!shell) return;
      shell.style.setProperty("--toolbox-width", width + "px");
      return () => shell.style.removeProperty("--toolbox-width");
    }, [shell, width]);
    useLayoutEffect(() => {
      if (embedded || !panel.current) return;
      try { panel.current.inert = !open; } catch {}
    }, [embedded, open]);
    useEffect(() => {
      if (embedded || !open) return;
      try { window.dispatchEvent(new CustomEvent("gm:toolbox-open")); } catch {}
    }, [embedded, open]);
    useEffect(() => {
      const onRightPanelOpen = () => {
        if (!embedded) setOpen(false);
      };
      window.addEventListener("gm:right-panel-open", onRightPanelOpen);
      return () => window.removeEventListener("gm:right-panel-open", onRightPanelOpen);
    }, [embedded]);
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
    const close = () => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus?.({ preventScroll: true })); };
    useLayoutEffect(() => {
      if (!embedded && detail) {
        setOpen(true);
        requestAnimationFrame(() => panel.current?.querySelector(".studio-canva button")?.focus?.({ preventScroll: true }));
      }
    }, [embedded, !!detail]);
    const toggle = () => {
      if (embedded) onToggleWorkspace?.();
      else if (open) close();
      else setOpen(true);
    };
    useLayoutEffect(() => {
      if (embedded || !open || !shell || !panel.current) return;
      const shelf = top.current;
      const header = shell.querySelector(".work-bar");
      const updateInset = () => {
        const shelfBottom = shelf ? shelf.getBoundingClientRect().bottom : 0;
        const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
        const edge = Math.max(shelfBottom, headerBottom, 48);
        panel.current?.style.setProperty("--shelf-bottom", Math.ceil(edge) + "px");
      };
      updateInset();
      const observer = new ResizeObserver(updateInset);
      if (shelf) observer.observe(shelf);
      if (header) observer.observe(header);
      window.addEventListener("resize", updateInset);
      const focusRaf = requestAnimationFrame(() => {
        if (panel.current && !panel.current.inert) {
          panel.current.querySelector(".tb-close")?.focus?.({ preventScroll: true });
        }
      });
      return () => {
        cancelAnimationFrame(focusRaf);
        observer.disconnect();
        window.removeEventListener("resize", updateInset);
      };
    }, [open, shell, embedded]);
    useEffect(() => {
      function key(event) {
        if (event.defaultPrevented || event.repeat || event.isComposing || document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')) return;
        if (event.altKey && event.shiftKey && event.code === "KeyB") {
          event.preventDefault(); toggle();
        } else if (event.key === "Escape" && (embedded ? workspaceOpen : open) && panel.current?.contains(event.target)) {
          event.preventDefault(); toggle(); (embedded ? document.querySelector(".ag-right-trigger") : trigger.current)?.focus?.({ preventScroll: true });
        }
      }
      window.addEventListener("keydown", key);
      return () => window.removeEventListener("keydown", key);
    }, [open, embedded, workspaceOpen, onToggleWorkspace]);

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
      const item = shell?.querySelector('[data-tool="' + CSS.escape(id) + '"] [aria-pressed="true"]');
      (item?.closest('[aria-hidden="true"]') ? trigger.current : item)?.focus?.({ preventScroll: true });
    }, [pins, shell]);
    function start(event, id) {
      if (!event.isPrimary || event.button !== 0 || gesture.current) return;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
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
        const hit = ref => {
          const rect = ref.current?.getBoundingClientRect();
          return rect && event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
        };
        if (((open || workspaceOpen) && hit(panel)) || hit(trigger)) place(drag.id, "box");
        else if (hit(top)) place(drag.id, "top");
        else if (hit(bottom)) place(drag.id, "bottom");
      }
      setDragging(false);
    }

    function shelf(zone, items = tools) {
      return items.filter(([id]) => (pins[id] || "box") === zone).map(([id, name, symbol, disabled]) => html`
        <div key=${id} class="tb-item" data-tool=${id}>
          ${arrange && html`<span class="tb-grip" title=${name + " aracını taşı"} aria-hidden="true"
            onPointerDown=${e => start(e,id)} onPointerMove=${move}
            onPointerUp=${e => finish(e,false)} onPointerCancel=${e => finish(e,true)}
            onLostPointerCapture=${e => finish(e,true)}>⠿</span>`}
          <button type="button" class="tb-action" disabled=${disabled} onClick=${() => {
            if (!embedded && open && !pinned && id !== "canva") close();
            onAction(id);
          }}><${Icon} n=${symbol} s=${16}/><span>${name}</span></button>
          ${arrange && html`<div class="tb-placements" role="group" aria-label=${name + " konumu"}>
            ${Object.entries(labels).map(([key,label]) => html`<button key=${key} type="button" title=${label}
              aria-label=${label} aria-pressed=${zone===key} onClick=${()=>{if(zone!==key)place(id,key,true)}}>
              <${Icon} n=${placementIcons[key]} s=${16}/></button>`)}
          </div>`}</div>`);
    }
    const creative = new Set(["canva", "higgsfield", "media", "templates", "properties", "design"]);
    const connection = id => id === "connections" || id === "drive" || id.startsWith("connector:");
    const categories = [
      ["Tasarım ve medya", ([id]) => creative.has(id)],
      ["Proje araçları", ([id]) => !creative.has(id) && !connection(id)],
      ["Bağlantılar", ([id]) => connection(id)]
    ];
    const contents = html`<div class="tb-body" ref=${embedded ? panel : null}>
      <div class="tb-organize"><button type="button" aria-pressed=${arrange} onClick=${() => setArrange(value => !value)}>
        <${Icon} n="sliders" s=${16}/>${arrange ? "Düzenlemeyi bitir" : "Kısayolları düzenle"}</button></div>
      ${categories.map(([label, includes]) => {
        const items = shelf("box", tools.filter(includes));
        return items.length ? html`<section key=${label} aria-label=${label}><h3>${label}</h3>${items}</section>` : null;
      })}
    </div>`;
    const control = html`<button type="button" class="tb-toggle ib" ref=${trigger}
      aria-expanded=${embedded ? workspaceOpen : open} aria-controls=${embedded ? "studio-workspace-pane" : "workspace-toolbox"}
      aria-label=${embedded ? (workspaceOpen ? "Çalışma bölmesini kapat" : "Çalışma bölmesini aç") : (open ? "Araç çantasını kapat" : "Araç çantasını aç")}
      title=${embedded ? "Çalışma bölmesini aç/kapat (Alt+Shift+B)" : "Araç çantası (Alt+Shift+B)"} onClick=${toggle}><${Icon} n=${embedded ? "layout" : "box"} s=${18}/></button>`;
    return html`<${React.Fragment}>
      ${!embedded && hosts.toolbar && ReactDOM.createPortal(control, hosts.toolbar)}
      <div role="group" aria-label="Üst araç satırı" class=${"tb-shelf tb-top" + (dragging ? " tb-target" : "")} ref=${top}>
        ${shelf("top")}${dragging && html`<small>Üste bırak</small>`}
      </div>
      <div role="group" aria-label="Alt araç satırı" class=${"tb-shelf tb-bottom" + (dragging ? " tb-target" : "")} ref=${bottom}>${shelf("bottom")}${dragging && html`<small>Alta bırak</small>`}</div>
      ${embedded && hosts.contents && ReactDOM.createPortal(contents, hosts.contents)}
      ${!embedded && shell && ReactDOM.createPortal(html`<aside id="workspace-toolbox" ref=${panel} class="tb-panel"
        aria-hidden=${!open} data-open=${open} data-pinned=${pinned} aria-label="Çanta">
        <header><strong>Çanta</strong>
          <button type="button" title="Paneli sabitle" aria-label="Paneli sabitle" aria-pressed=${pinned} onClick=${() => setPinned(!pinned)}><${Icon} n="pin" s=${17}/></button>
          <button type="button" title="Panel genişliğini değiştir" aria-label="Panel genişliğini değiştir" onClick=${() => setWidth(width >= 400 ? 280 : 440)}><${Icon} n="expand" s=${16}/></button>
          <button type="button" class="tb-close" aria-label="Çantayı kapat" onClick=${close}><${Icon} n="x" s=${16}/></button></header>
        <div class="tb-scroll" hidden=${!!detail}>${contents}</div>
        ${detail && html`<div class="tb-scroll">${detail}</div>`}
        <${StudioResizer} className="tb-resize" label="Çanta genişliği" controls="workspace-toolbox"
          min=${244} max=${520} step=${16} value=${width} onChange=${setWidth}
          atPointer=${x => { const r = panel.current?.getBoundingClientRect(); return r ? r.right - x : null; }}/>
      </aside>`, shell)}
      ${dragging && shell && ReactDOM.createPortal(html`<div class="tb-drag-shield" aria-hidden="true"></div>`,shell)}
    <//>`;
  }
  return { WorkspaceToolbox, StudioResizer };
};
