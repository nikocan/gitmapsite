/* Gitmapp v6.71.0 — İnteraktif, Taşınabilir, Şekil Değiştiren & Simge Durumuna Küçülebilen Sihirli Prompt */
window.GitmappMagicPrompt = function ({ React, html, Icon }) {
  const { useState, useEffect, useRef } = React;

  const ZONE_LABEL = {
    bottom: "Alt şerit",
    top: "Üst çubuk",
    left: "Sol kenar",
    right: "Sağ kenar",
    float: "Serbest kart"
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function detectZone(cx, cy, vw, vh) {
    if (vw < 640) {
      if (cy <= 115) return "top";
      if (cy >= vh - 140) return "bottom";
      return "float";
    }
    if (cy <= 108) return "top";
    if (cy >= vh - 135) return "bottom";
    const edge = Math.max(130, Math.min(200, vw * 0.16));
    if (cx <= edge) return "left";
    if (cx >= vw - edge) return "right";
    return "float";
  }

  function MagicPromptHost({
    mode,
    setMode,
    shape,
    setShape,
    fullscreen = false,
    busy = false,
    children
  }) {
    const [floatPos, setFloatPos] = useState(() => {
      try {
        const s = JSON.parse(localStorage.getItem("gmMagicPromptPos") || "null");
        if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) return s;
      } catch {}
      return { x: Math.max(24, Math.round((window.innerWidth - 460) / 2)), y: Math.max(84, Math.round(window.innerHeight - 230)) };
    });
    const [orbPos, setOrbPos] = useState(() => {
      try {
        const s = JSON.parse(localStorage.getItem("gmMagicOrbPos") || "null");
        if (s && Number.isFinite(s.x) && Number.isFinite(s.y)) return s;
      } catch {}
      return { x: Math.max(16, window.innerWidth - 168), y: Math.max(76, window.innerHeight - 72) };
    });
    const [dragging, setDragging] = useState(false);
    const [dragPos, setDragPos] = useState(null);
    const [previewZone, setPreviewZone] = useState(null);
    const shellRef = useRef(null);
    const orbRef = useRef(null);

    // Pencere boyutu değişince serbest konumu ve küreyi ekran sınırında tut
    useEffect(() => {
      const onResize = () => {
        setFloatPos((p) => ({
          x: clamp(p.x, 12, Math.max(12, window.innerWidth - 360)),
          y: clamp(p.y, 56, Math.max(56, window.innerHeight - 160))
        }));
        setOrbPos((p) => ({
          x: clamp(p.x, 12, Math.max(12, window.innerWidth - 64)),
          y: clamp(p.y, 56, Math.max(56, window.innerHeight - 64))
        }));
      };
      addEventListener("resize", onResize);
      return () => removeEventListener("resize", onResize);
    }, []);

    useEffect(() => {
      try { localStorage.setItem("gmMagicPromptPos", JSON.stringify(floatPos)); } catch {}
    }, [floatPos]);

    useEffect(() => {
      try { localStorage.setItem("gmMagicOrbPos", JSON.stringify(orbPos)); } catch {}
    }, [orbPos]);

    // Kısayol: Ctrl/⌘+Shift+P ile Sihirli Prompt'u anında çağır / küçült
    useEffect(() => {
      const onKey = (e) => {
        if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "p") {
          e.preventDefault();
          setMode((cur) => cur === "floating" ? (fullscreen ? "minimized" : "docked") : "floating");
          setTimeout(() => document.querySelector(".gm-mp-shell textarea.gta")?.focus({ preventScroll: true }), 40);
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [fullscreen, setMode]);

    function startShellDrag(e) {
      if (e.target.closest("button,input,textarea,select,a")) return;
      const el = shellRef.current;
      if (!el) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const offX = e.clientX - rect.left;
      const offY = e.clientY - rect.top;
      setDragging(true);
      setDragPos({ x: rect.left, y: rect.top, w: rect.width });
      let latestZone = shape;
      let latestX = rect.left;
      let latestY = rect.top;

      const move = (ev) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        latestX = clamp(ev.clientX - offX, 8, Math.max(8, vw - Math.min(rect.width, vw - 16)));
        latestY = clamp(ev.clientY - offY, 44, Math.max(44, vh - 80));
        setDragPos({ x: latestX, y: latestY, w: rect.width });
        latestZone = detectZone(ev.clientX, ev.clientY, vw, vh);
        setPreviewZone(latestZone);
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        setDragging(false);
        setDragPos(null);
        setPreviewZone(null);
        setShape(latestZone);
        if (latestZone === "float") {
          setFloatPos({ x: Math.round(latestX), y: Math.round(latestY) });
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function startOrbPointer(e) {
      e.preventDefault();
      const el = orbRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const offX = startX - rect.left;
      const offY = startY - rect.top;
      let moved = false;
      let curX = rect.left;
      let curY = rect.top;

      const move = (ev) => {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 6) moved = true;
        if (!moved) return;
        curX = clamp(ev.clientX - offX, 10, Math.max(10, window.innerWidth - rect.width - 10));
        curY = clamp(ev.clientY - offY, 54, Math.max(54, window.innerHeight - rect.height - 10));
        setOrbPos({ x: Math.round(curX), y: Math.round(curY) });
      };
      const up = () => {
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        if (!moved) {
          // Tıklandı: kürenin bulunduğu konuma uygun şekille sihirli prompt'u aç!
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const zone = detectZone(cx, cy, window.innerWidth, window.innerHeight);
          setShape(zone);
          if (zone === "float") {
            setFloatPos({
              x: clamp(Math.round(cx - 220), 12, Math.max(12, window.innerWidth - 460)),
              y: clamp(Math.round(cy - 80), 56, Math.max(56, window.innerHeight - 200))
            });
          }
          setMode("floating");
          setTimeout(() => document.querySelector(".gm-mp-shell textarea.gta")?.focus({ preventScroll: true }), 40);
        }
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    function minimizeHere() {
      const rect = shellRef.current?.getBoundingClientRect();
      if (rect) {
        setOrbPos({
          x: clamp(Math.round(rect.right - 148), 12, Math.max(12, window.innerWidth - 156)),
          y: clamp(Math.round(rect.bottom - 52), 56, Math.max(56, window.innerHeight - 60))
        });
      }
      setMode("minimized");
    }

    const effectiveMode = fullscreen && mode === "docked" ? "minimized" : mode;

    // Normal sabit durum (docked) — akış içinde sıfır ek kaplama
    if (effectiveMode === "docked") {
      return children;
    }

    // Simge durumu: taşınabilir sihirli prompt küresi (taslağı korumak için çocuklar gizli tutulur)
    if (effectiveMode === "minimized") {
      return html`
        <div class="gm-mp-portal">
          <div hidden=${true}>${children}</div>
          <button
            ref=${orbRef}
            type="button"
            class="gm-mp-orb"
            data-busy=${busy}
            style=${{ left: orbPos.x + "px", top: orbPos.y + "px" }}
            aria-label="Sihirli Prompt'u aç (sürükleyerek taşı)"
            title="Sihirli Prompt'u aç · Sürükle ve istediğin yere bırak (Ctrl/⌘+Shift+P)"
            onPointerDown=${startOrbPointer}
          >
            <${Icon} n="sparkles" s=${17}/>
            <span>${busy ? "Üretiliyor…" : "Sihirli Prompt"}</span>
            ${busy && html`<i class="gm-mp-orb-dot" aria-hidden="true"></i>`}
          </button>
        </div>
      `;
    }

    const activeStyle = dragging && dragPos
      ? { left: dragPos.x + "px", top: dragPos.y + "px", right: "auto", bottom: "auto", transform: "none", width: Math.min(dragPos.w, window.innerWidth - 20) + "px" }
      : shape === "float"
      ? { left: floatPos.x + "px", top: floatPos.y + "px" }
      : undefined;

    return html`
      <div class="gm-mp-portal">
        ${dragging && previewZone && previewZone !== "float" && html`
          <div class="gm-mp-dropzone" data-zone=${previewZone} aria-hidden="true">
            <span>${ZONE_LABEL[previewZone]} olarak yerleştir</span>
          </div>
        `}
        <section
          ref=${shellRef}
          class="gm-mp-shell"
          data-shape=${dragging ? "float" : shape}
          data-dragging=${dragging}
          style=${activeStyle}
          aria-label="Taşınabilir Sihirli Prompt"
        >
          <header class="gm-mp-head" onPointerDown=${startShellDrag} title="Sürükleyerek istediğin kenara veya alana bırak">
            <span class="gm-mp-grip" aria-hidden="true"></span>
            <span class="gm-mp-label">
              <${Icon} n="sparkles" s=${12}/>
              <b>Sihirli Prompt</b>
              <span>· ${ZONE_LABEL[previewZone || shape] || "Serbest"}</span>
            </span>
            <div class="gm-mp-acts" role="group" aria-label="Prompt yerleşimi">
              <button type="button" class="gm-mp-ib" aria-pressed=${shape === "left"} aria-label="Sol kenara yasla" title="Sol kenar" onClick=${() => setShape("left")}><${Icon} n="arrowLeft" s=${13}/></button>
              <button type="button" class="gm-mp-ib" aria-pressed=${shape === "bottom"} aria-label="Alt kenara yasla" title="Alt şerit" onClick=${() => setShape("bottom")}><${Icon} n="chevDown" s=${13}/></button>
              <button type="button" class="gm-mp-ib" aria-pressed=${shape === "right"} aria-label="Sağ kenara yasla" title="Sağ kenar" onClick=${() => setShape("right")}><${Icon} n="arrowRight" s=${13}/></button>
              <button type="button" class="gm-mp-ib" aria-label="Simge durumuna küçült" title="Simge durumuna küçült" onClick=${minimizeHere}><${Icon} n="minus" s=${14}/></button>
              ${!fullscreen && html`
                <button type="button" class="gm-mp-ib" aria-label="Normal konuma sabitle" title="Alt alana geri sabitle" onClick=${() => setMode("docked")}><${Icon} n="x" s=${14}/></button>
              `}
            </div>
          </header>
          <div class="gm-mp-body">${children}</div>
        </section>
      </div>
    `;
  }

  return { MagicPromptHost };
};
