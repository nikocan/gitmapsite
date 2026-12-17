/* Gitmapp v6.72.0 — Antigravity Dokunmatik Parmak Hareketleri & Serbest Taşıma Motoru
 * - Sol kenardan sağa kaydır: Sol menüyü aç; açık menüde sola kaydır: kapat
 * - Sağ kenardan sola kaydır: Tasarım Denetçisi / Sağ Web Panelini aç; sağa kaydır: kapat
 * - İki parmakla yatay kaydır: Sayfalar veya Stüdyo sekmeleri arasında geçiş
 * - İki parmakla kıstır/aç (pinch): Tasarım & Önizleme tuvalini yakınlaştır / tam ekrana genişlet
 * - Serbest taşıma yardımcıları: tüm taşınabilir alanlar ekranın her yerine taşınabilir
 */
(function (root) {
  "use strict";

  const EDGE_PX = 40;
  const SWIPE_THRESHOLD = 52;
  const TWO_FINGER_SWIPE_PX = 60;
  const PINCH_LOCK_PX = 26;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function clampRect(x, y, w, h, vw, vh, margin = 8) {
    const safeW = Math.min(Math.max(32, w || 44), Math.max(32, vw - margin * 2));
    const safeH = Math.min(Math.max(32, h || 44), Math.max(32, vh - margin * 2));
    return {
      x: Math.round(clamp(x, margin, Math.max(margin, vw - safeW - margin))),
      y: Math.round(clamp(y, margin, Math.max(margin, vh - safeH - margin)))
    };
  }

  // Reference-counted global drag shield so iframes never swallow pointer events during drags/resizes
  let dragDepth = 0;
  function setGlobalDrag(active) {
    const doc = root.document;
    if (!doc?.documentElement) return;
    if (active) {
      dragDepth++;
      doc.documentElement.classList.add("gm-dragging");
    } else {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) doc.documentElement.classList.remove("gm-dragging");
    }
  }
  function resetGlobalDrag() {
    dragDepth = 0;
    root.document?.documentElement?.classList?.remove("gm-dragging");
  }
  root.addEventListener?.("blur", resetGlobalDrag);
  root.document?.addEventListener?.("visibilitychange", () => {
    if (root.document.hidden) resetGlobalDrag();
  });

  function classifyTwoFinger(start, cur) {
    const dx = cur.mx - start.mx;
    const dy = cur.my - start.my;
    const dDist = cur.dist - start.dist;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const absDist = Math.abs(dDist);
    if (absDist >= PINCH_LOCK_PX && absDist >= absDx * 0.55) {
      return { kind: "pinch", scale: start.dist > 0 ? cur.dist / start.dist : 1, dDist, dx, dy };
    }
    if (absDx >= TWO_FINGER_SWIPE_PX && absDx > absDy * 1.35 && absDist < PINCH_LOCK_PX * 1.4) {
      return { kind: "swipe", dir: dx < 0 ? 1 : -1, dx, dy };
    }
    return { kind: "pending", scale: start.dist > 0 ? cur.dist / start.dist : 1, dx, dy, dDist };
  }

  function classifyEdgeSwipe(startX, startY, curX, curY, vw, opts = {}) {
    const dx = curX - startX;
    const dy = curY - startY;
    const edge = opts.edgePx || EDGE_PX;
    const threshold = opts.threshold || SWIPE_THRESHOLD;
    if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 0.9) return { kind: "cancel" };
    if (startX <= edge && dx >= threshold && dx > Math.abs(dy) * 1.4) {
      return { kind: "open-left", dx, progress: clamp(dx / 120, 0, 1) };
    }
    if (startX >= vw - edge && dx <= -threshold && -dx > Math.abs(dy) * 1.4) {
      return { kind: "open-right", dx, progress: clamp(-dx / 120, 0, 1) };
    }
    if (startX <= edge && dx > 12 && dx > Math.abs(dy) * 1.2) {
      return { kind: "pull-left", dx, progress: clamp(dx / 120, 0, 1) };
    }
    if (startX >= vw - edge && dx < -12 && -dx > Math.abs(dy) * 1.2) {
      return { kind: "pull-right", dx, progress: clamp(-dx / 120, 0, 1) };
    }
    return { kind: "none", dx, dy };
  }

  function canScrollHorizontally(target, dx) {
    let el = target instanceof Element ? target : target?.parentElement;
    while (el && el !== root.document?.body) {
      if (el.matches?.('input[type="range"],[role="slider"],.ag-resize-handle,.ag-side-resize,.studio-resizer,.ds-inspector-resize,.gm-dc-viewport')) {
        return true;
      }
      const style = root.getComputedStyle?.(el);
      if (style && /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 4) {
        if (dx > 0 && el.scrollLeft > 2) return true;
        if (dx < 0 && el.scrollLeft < el.scrollWidth - el.clientWidth - 2) return true;
      }
      el = el.parentElement;
    }
    return false;
  }

  function isBlockedByModal(target) {
    const doc = root.document;
    if (!doc) return false;
    if (doc.querySelector('dialog[open], .ag-capture-overlay, .gm-welcome-gate, .kok-bg, .st-bg, .pk-view, .depo-lb, .zoom-bg')) {
      return true;
    }
    if (target?.closest?.('[data-no-gesture="true"], .gm-mp-shell[data-dragging="true"], .gmdock.drag, .plt.drag, .picker-dock.drag')) {
      return true;
    }
    return false;
  }

  function attach(callbacks = {}) {
    const doc = root.document;
    if (!doc) return () => {};
    const reduced = () => !!root.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const haptic = (ms) => { try { root.navigator?.vibrate?.(ms); } catch {} };

    // Create subtle visual gesture indicators (edge pull pills + floating HUD)
    const hud = doc.createElement("div");
    hud.className = "gm-gesture-hud";
    hud.setAttribute("role", "status");
    hud.setAttribute("aria-live", "polite");
    hud.setAttribute("aria-hidden", "true");

    const edgeLeft = doc.createElement("div");
    edgeLeft.className = "gm-edge-pill left";
    edgeLeft.setAttribute("aria-hidden", "true");
    edgeLeft.innerHTML = '<span class="gm-ep-bar"></span><span class="gm-ep-txt">Menü</span>';

    const edgeRight = doc.createElement("div");
    edgeRight.className = "gm-edge-pill right";
    edgeRight.setAttribute("aria-hidden", "true");
    edgeRight.innerHTML = '<span class="gm-ep-txt">Panel</span><span class="gm-ep-bar"></span>';

    doc.body.append(hud, edgeLeft, edgeRight);

    let hudTimer = 0;
    function showHud(text, sub = "") {
      clearTimeout(hudTimer);
      hud.innerHTML = sub ? `<b>${text}</b><small>${sub}</small>` : `<b>${text}</b>`;
      hud.dataset.on = "1";
      hud.setAttribute("aria-hidden", "false");
      hudTimer = root.setTimeout(() => {
        hud.dataset.on = "0";
        hud.setAttribute("aria-hidden", "true");
      }, 1500);
    }

    function hideHud() {
      clearTimeout(hudTimer);
      hud.dataset.on = "0";
      hud.setAttribute("aria-hidden", "true");
    }

    function hideEdges() {
      edgeLeft.dataset.on = "0";
      edgeRight.dataset.on = "0";
      edgeLeft.style.removeProperty("--ep-p");
      edgeRight.style.removeProperty("--ep-p");
      const sheet = doc.getElementById("mobile-navigation");
      if (sheet) {
        sheet.style.removeProperty("transform");
        sheet.classList.remove("gm-swiping");
      }
      const sheetBg = doc.querySelector(".sheet-bg");
      if (sheetBg) sheetBg.style.removeProperty("opacity");
      const sideNav = doc.getElementById("workspace-navigation");
      if (sideNav) {
        sideNav.style.removeProperty("transform");
        sideNav.classList.remove("gm-swiping");
      }
      const rightPanel = doc.querySelector(".ag-right-panel.open");
      if (rightPanel) {
        rightPanel.style.removeProperty("transform");
        rightPanel.classList.remove("gm-swiping");
      }
      const rightBg = doc.querySelector(".ag-rp-backdrop");
      if (rightBg) rightBg.style.removeProperty("opacity");
    }

    let one = null;
    let two = null;

    function touchPair(touches) {
      const a = touches[0], b = touches[1];
      return {
        mx: (a.clientX + b.clientX) / 2,
        my: (a.clientY + b.clientY) / 2,
        dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY)
      };
    }

    function onTouchStart(e) {
      if (isBlockedByModal(e.target)) { one = null; two = null; return; }
      const n = e.touches?.length || 0;
      if (n === 2) {
        one = null;
        hideEdges();
        const pair = touchPair(e.touches);
        const canvasEl = e.target?.closest?.(".ds-board, .ws-prev, .studio-stage");
        two = {
          ...pair,
          at: performance.now(),
          locked: null, // "pinch" | "swipe"
          inCanvas: !!canvasEl,
          canvasKind: e.target?.closest?.(".ds-board") ? "design" : canvasEl ? "preview" : null,
          lastScale: 1
        };
        return;
      }
      if (n !== 1) { one = null; two = null; hideEdges(); return; }
      const t = e.touches[0];
      const vw = root.innerWidth || 390;
      const target = e.target;
      const inMobileNav = !!target?.closest?.("#mobile-navigation, .sheet-bg");
      const inDesktopSide = !!target?.closest?.("#workspace-navigation");
      const inRightPanel = !!target?.closest?.(".ag-right-panel");
      const inInspector = !!target?.closest?.("#scene-inspector");
      const inBottomBar = !!target?.closest?.(".bnav");
      const inInput = !!target?.closest?.("input,textarea,select,[contenteditable=true]");
      const inManualControl = !!target?.closest?.(
        ".sidebar-toggle, .work-mobile, .ag-side-resize, .ag-resize-handle, .gm-drawer-resize, .studio-resizer, .ds-inspector-resize, .tb-toggle, .ag-right-trigger, .desktop-nav-rail button, .work-bar button:not([role=tab]), [role=slider], .ds-board, .gm-dc-viewport, canvas, iframe"
      );
      if (inManualControl) { one = null; return; }
      if (inInput || root.getSelection?.()?.isCollapsed === false) { one = null; return; }

      const tabBar = target?.closest?.(".gm-top-tabs, .studio-workspace-bar");
      const surface = target?.closest?.(".ws-msgs, .cp-msgs, .view-in");
      const interactive = target?.closest?.("button,a,summary,label,pre,code,[draggable=true],[role=button],[role=tab]");
      let mode = null;
      if (inMobileNav || (inDesktopSide && !callbacks.isLeftClosed?.())) {
        mode = "close-left";
      } else if (inRightPanel && callbacks.isRightOpen?.()) {
        mode = "close-right";
      } else if (inInspector && callbacks.isInspectorOpen?.()) {
        mode = "close-inspector";
      } else if (inBottomBar) {
        // iPhone-style single-finger swipe on bottom bar to switch pages smoothly with one hand
        mode = "bar-page-swipe";
      } else if (t.clientX <= EDGE_PX && callbacks.isLeftClosed?.()) {
        mode = "edge-left";
      } else if (t.clientX >= vw - EDGE_PX && !callbacks.isRightOpen?.()) {
        mode = "edge-right";
      } else if (tabBar && (!interactive || interactive.matches("[role=tab]"))) {
        mode = "bar-page-swipe";
      } else if (!interactive && target?.closest?.("#studio-workspace-pane")) {
        if (target.closest(".studio-pane") && callbacks.isRightOpen?.()) mode = "close-right";
      } else if (surface && !interactive && !callbacks.isRightOpen?.()) {
        mode = "bar-page-swipe";
      } else if (!interactive && target?.closest?.(".ws-msgs") && callbacks.isRightOpen?.()) {
        mode = "bar-page-swipe";
      }
      if (!mode) { one = null; return; }

      one = {
        mode,
        x0: t.clientX,
        y0: t.clientY,
        dx: 0,
        dy: 0,
        vw,
        target,
        at: performance.now(),
        active: false
      };
    }

    function onTouchMove(e) {
      if (two && e.touches?.length === 2) {
        const cur = touchPair(e.touches);
        const res = classifyTwoFinger(two, cur);
        if (!two.locked && (res.kind === "pinch" || res.kind === "swipe")) {
          two.locked = res.kind;
        }
        if (two.locked === "pinch" && two.inCanvas) {
          const scale = clamp(res.scale, 0.5, 2.5);
          two.lastScale = scale;
          root.dispatchEvent(new CustomEvent("gm:canvas-pinch", {
            detail: { kind: two.canvasKind, phase: "move", scale, delta: scale - 1 }
          }));
          if (!reduced()) {
            const pct = Math.round(scale * 100);
            showHud("Tuval %" + pct, scale >= 1.32 ? "Bırakınca tuval genişler" : "İki parmak yakınlaştırma");
          }
        } else if (two.locked === "swipe") {
          const preview = callbacks.peekPage?.(res.dir);
          if (preview) {
            showHud(res.dir > 0 ? `${preview} →` : `← ${preview}`, "İki parmak sayfa geçişi");
          }
        }
        two.cur = cur;
        return;
      }

      if (!one || e.touches?.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - one.x0;
      const dy = t.clientY - one.y0;
      one.dx = dx;
      one.dy = dy;

      if (!one.active) {
        if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.1) {
          if (one.mode === "close-inspector" && dy > 20 && one.target?.closest?.(".ds-panel-head")) {
            one.active = true;
            one.vertical = true;
          } else {
            one = null;
            hideEdges();
            return;
          }
        } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (canScrollHorizontally(one.target, dx)) {
            one = null;
            hideEdges();
            return;
          }
          one.active = true;
        } else {
          return;
        }
      }

      if (one.mode === "bar-page-swipe" && Math.abs(dx) > 22) {
        const dir = dx < 0 ? 1 : -1;
        const preview = callbacks.peekPage?.(dir);
        if (preview) showHud(dir > 0 ? `${preview} →` : `← ${preview}`, "Sayfa geçişi · bırak");
      } else if (one.mode === "edge-left" && dx > 0) {
        const p = clamp(dx / 108, 0, 1);
        edgeLeft.dataset.on = "1";
        edgeLeft.style.setProperty("--ep-p", p.toFixed(3));
        edgeLeft.querySelector(".gm-ep-txt").textContent = p >= 0.48 ? "Bırak · Menü" : "Menü";
      } else if (one.mode === "edge-right" && dx < 0) {
        const p = clamp(-dx / 108, 0, 1);
        const label = callbacks.rightEdgeLabel?.() || "Panel";
        edgeRight.dataset.on = "1";
        edgeRight.style.setProperty("--ep-p", p.toFixed(3));
        edgeRight.querySelector(".gm-ep-txt").textContent = p >= 0.48 ? "Bırak · " + label : label;
      } else if (one.mode === "close-left" && dx < 0 && !reduced()) {
        const sheet = doc.getElementById("mobile-navigation");
        if (sheet) {
          const w = Math.max(180, sheet.offsetWidth || 300);
          sheet.classList.add("gm-swiping");
          sheet.style.transform = `translate3d(${Math.max(-w, dx)}px,0,0)`;
          const bg = doc.querySelector(".sheet-bg");
          if (bg) bg.style.opacity = String(clamp(1 - Math.abs(dx) / (w * 1.15), 0.18, 1));
        } else {
          const sideNav = doc.getElementById("workspace-navigation");
          if (sideNav) {
            const w = Math.max(180, sideNav.offsetWidth || 260);
            sideNav.classList.add("gm-swiping");
            sideNav.style.transform = `translate3d(${Math.max(-w * 0.45, dx * 0.6)}px,0,0)`;
          }
        }
      } else if (one.mode === "close-right" && dx > 0 && !reduced()) {
        const rp = doc.querySelector(".ag-right-panel.open");
        if (rp) {
          const w = Math.max(240, rp.offsetWidth || 360);
          rp.classList.add("gm-swiping");
          rp.style.transform = `translate3d(${Math.min(w, dx)}px,0,0)`;
          const bg = doc.querySelector(".ag-rp-backdrop");
          if (bg) bg.style.opacity = String(clamp(1 - dx / (w * 1.15), 0.18, 1));
        }
      }
    }

    function onTouchEnd(e) {
      if (two) {
        const cur = two.cur || two;
        const res = classifyTwoFinger(two, cur);
        if (two.locked === "pinch" && two.inCanvas) {
          root.dispatchEvent(new CustomEvent("gm:canvas-pinch", {
            detail: { kind: two.canvasKind, phase: "end", scale: two.lastScale, expandTrigger: two.lastScale >= 1.32 }
          }));
          haptic(8);
          callbacks.track?.("gesture", { query: "pinch:" + two.canvasKind });
        } else if ((two.locked === "swipe" || res.kind === "swipe") && Math.abs(cur.mx - two.mx) >= TWO_FINGER_SWIPE_PX) {
          const dir = (cur.mx - two.mx) < 0 ? 1 : -1;
          const switched = callbacks.switchPage?.(dir);
          if (switched) {
            haptic(10);
            showHud(dir > 0 ? `${switched} →` : `← ${switched}`, "İki parmak geçişi");
            callbacks.track?.("gesture", { query: "two-finger-page:" + (dir > 0 ? "next" : "prev") });
          }
        }
        two = null;
        return;
      }

      if (!one) { hideEdges(); return; }
      const g = one;
      one = null;
      const dt = Math.max(1, performance.now() - g.at);
      const vx = g.dx / dt;
      hideEdges();

      if (!g.active) return;
      if (e.cancelable) e.preventDefault();

      if (g.mode === "bar-page-swipe" && (Math.abs(g.dx) >= 48 || (Math.abs(g.dx) >= 28 && Math.abs(vx) > 0.35))) {
        const dir = g.dx < 0 ? 1 : -1;
        const switched = callbacks.switchPage?.(dir);
        if (switched) {
          haptic(10);
          showHud(dir > 0 ? `${switched} →` : `← ${switched}`, "Kaydırarak geçiş");
          callbacks.track?.("gesture", { query: "bar-page:" + (dir > 0 ? "next" : "prev") });
        }
      } else if (g.mode === "edge-left" && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))) {
        haptic(8);
        callbacks.openLeft?.();
        callbacks.track?.("gesture", { query: "edge-open-left" });
      } else if (g.mode === "close-left" && (g.dx <= -SWIPE_THRESHOLD || (g.dx <= -32 && vx < -0.32))) {
        haptic(6);
        callbacks.closeLeft?.();
        callbacks.track?.("gesture", { query: "swipe-close-left" });
      } else if (g.mode === "edge-right" && (g.dx <= -SWIPE_THRESHOLD || (g.dx <= -32 && vx < -0.32))) {
        haptic(8);
        callbacks.openRightEdge?.();
        callbacks.track?.("gesture", { query: "edge-open-right" });
      } else if (g.mode === "close-right" && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))) {
        haptic(6);
        callbacks.closeRight?.();
        callbacks.track?.("gesture", { query: "swipe-close-right" });
      } else if (g.mode === "close-inspector" && ((g.vertical && g.dy >= 52) || (!g.vertical && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))))) {
        haptic(6);
        callbacks.closeDesignInspector?.();
        callbacks.track?.("gesture", { query: "swipe-close-inspector" });
      }
    }

    function onTouchCancel() {
      one = null;
      two = null;
      hideEdges();
      hideHud();
    }

    function onWindowBlur() {
      one = null;
      two = null;
      hideEdges();
      hideHud();
    }

    function onVisibilityChange() {
      if (doc.hidden) onWindowBlur();
    }

    // Keyboard equivalent for page switching & panel controls
    function onKeyDown(e) {
      if (e.defaultPrevented || !e.altKey || !e.shiftKey) return;
      if (e.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const switched = callbacks.switchPage?.(dir);
        if (switched) {
          e.preventDefault();
          showHud(dir > 0 ? `${switched} →` : `← ${switched}`, "Alt+Shift+Ok");
        }
      }
    }

    doc.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    doc.addEventListener("touchmove", onTouchMove, { passive: true, capture: true });
    doc.addEventListener("touchend", onTouchEnd, { passive: false, capture: true });
    doc.addEventListener("touchcancel", onTouchCancel, { passive: true, capture: true });
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("blur", onWindowBlur);
    doc.addEventListener("visibilitychange", onVisibilityChange);

    return function detach() {
      clearTimeout(hudTimer);
      doc.removeEventListener("touchstart", onTouchStart, true);
      doc.removeEventListener("touchmove", onTouchMove, true);
      doc.removeEventListener("touchend", onTouchEnd, true);
      doc.removeEventListener("touchcancel", onTouchCancel, true);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("blur", onWindowBlur);
      doc.removeEventListener("visibilitychange", onVisibilityChange);
      hud.remove();
      edgeLeft.remove();
      edgeRight.remove();
    };
  }

  // ---- v6.79.0 Magnetic Snap & Reasonable Bounds Layout Engine ----
  function leftBounds(viewportW) {
    const vw = Number.isFinite(viewportW) && viewportW > 0 ? viewportW : 1280;
    const min = 216;
    const max = Math.max(248, Math.min(320, Math.round(vw * 0.28)));
    return {
      rail: 56,
      min,
      defaultW: clamp(260, min, max),
      max,
      collapseBelow: 152,
      midpoint: Math.round((152 + min) / 2), // 184px: nearest-side threshold
      expandAbove: 112
    };
  }

  function resolveLeftDrag(rawW, viewportW, opts = {}) {
    const b = leftBounds(viewportW);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    if (opts.fromCompact) {
      if (raw >= b.expandAbove) {
        const preview = clamp(Math.round(raw), b.min, b.max);
        return { intent: "expand", previewWidth: preview, label: `Genişlet → ${Math.max(b.defaultW, preview)}px`, snapping: true, tone: "accent" };
      }
      return { intent: "collapse", previewWidth: clamp(Math.round(raw), b.rail, b.expandAbove), label: "Daralt · 56px", snapping: false, tone: "neutral" };
    }
    if (raw < b.midpoint) {
      const rubber = Math.max(b.rail, Math.round(b.rail + Math.max(0, raw - b.rail) * 0.45));
      return { intent: "collapse", previewWidth: rubber, label: "← Daralt (56px)", snapping: true, tone: "warn" };
    }
    if (raw > b.max) {
      const rubber = Math.min(b.max + 14, Math.round(b.max + (raw - b.max) * 0.14));
      return { intent: "max", previewWidth: rubber, label: `${b.max}px · Maks`, snapping: true, tone: "accent" };
    }
    if (raw < b.min) {
      return { intent: "min", previewWidth: b.min, label: `${b.min}px · Min`, snapping: true, tone: "accent" };
    }
    if (Math.abs(raw - b.defaultW) <= 10) {
      return { intent: "default", previewWidth: b.defaultW, label: `${b.defaultW}px · İdeal`, snapping: true, tone: "accent" };
    }
    const px = Math.round(raw);
    return { intent: "resize", previewWidth: px, label: `${px}px`, snapping: false, tone: "neutral" };
  }

  function commitLeftSnap(rawW, viewportW, opts = {}) {
    const b = leftBounds(viewportW);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    if (opts.fromCompact) {
      if (raw >= b.expandAbove) {
        return { action: "expand", width: clamp(Math.max(b.defaultW, Math.round(raw)), b.min, b.max) };
      }
      return { action: "collapse", width: b.rail };
    }
    if (raw < b.midpoint) {
      return { action: "collapse", width: b.rail };
    }
    const target = Math.abs(raw - b.defaultW) <= 10 ? b.defaultW : Math.round(raw);
    return { action: "resize", width: clamp(target, b.min, b.max) };
  }

  function rightBounds(viewportW, opts = {}) {
    const vw = Number.isFinite(viewportW) && viewportW > 0 ? viewportW : 1280;
    const docked = !!opts.docked;
    const navW = Number.isFinite(opts.navW) ? opts.navW : 56;
    const min = 340;
    const safeDockMax = Math.max(min, vw - navW - 540);
    const max = docked
      ? Math.max(min, Math.min(600, safeDockMax))
      : Math.max(min, Math.min(600, Math.round(vw * 0.52)));
    const defaultW = clamp(Math.round(vw * 0.36), Math.min(380, max), Math.min(460, max));
    const wideAllowed = !docked || vw >= 1360;
    const wideW = Math.min(720, Math.max(max + 40, Math.round(vw * 0.62)));
    const closeBelow = 270;
    const closeMidpoint = Math.round((closeBelow + min) / 2); // 305px
    const wideAbove = Math.max(max + 44, Math.round(vw * 0.56));
    return { min, defaultW, max, wideW, wideAllowed, closeBelow, closeMidpoint, wideAbove };
  }

  function resolveRightDrag(rawW, viewportW, opts = {}) {
    const b = rightBounds(viewportW, opts);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    if (raw < b.closeMidpoint) {
      const preview = Math.max(240, Math.round(240 + Math.max(0, raw - 200) * 0.55));
      return { intent: "close", previewWidth: preview, label: "Kapat →", snapping: true, dim: true, tone: "warn" };
    }
    if (raw < b.min) {
      return { intent: "min", previewWidth: b.min, label: `${b.min}px · Min`, snapping: true, dim: false, tone: "accent" };
    }
    if (raw > b.wideAbove && b.wideAllowed) {
      const preview = Math.min(b.wideW + 14, Math.round(b.max + (raw - b.max) * 0.45));
      return { intent: "wide", previewWidth: preview, label: "← Geniş Odak", snapping: true, dim: false, tone: "accent" };
    }
    if (raw > b.max) {
      const preview = Math.min(b.max + 14, Math.round(b.max + (raw - b.max) * 0.14));
      return { intent: "max", previewWidth: preview, label: opts.docked ? `${b.max}px · Orta alan koruması` : `${b.max}px · Maks`, snapping: true, dim: false, tone: "accent" };
    }
    if (Math.abs(raw - b.defaultW) <= 12) {
      return { intent: "default", previewWidth: b.defaultW, label: `${b.defaultW}px · İdeal`, snapping: true, dim: false, tone: "accent" };
    }
    const px = Math.round(raw);
    return { intent: "resize", previewWidth: px, label: `${px}px`, snapping: false, dim: false, tone: "neutral" };
  }

  function commitRightSnap(rawW, viewportW, opts = {}) {
    const b = rightBounds(viewportW, opts);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    if (raw < b.closeMidpoint) {
      return { action: "close", width: b.defaultW, wide: false };
    }
    if (raw > b.wideAbove && b.wideAllowed) {
      return { action: "wide", width: b.wideW, wide: true };
    }
    const target = Math.abs(raw - b.defaultW) <= 12 ? b.defaultW : Math.round(raw);
    return { action: "resize", width: clamp(target, b.min, b.max), wide: false };
  }

  function resolveSplitSnap(rawPx, totalW, minPx, maxPx) {
    const safeMin = Math.min(minPx, maxPx);
    const safeMax = Math.max(minPx, maxPx);
    const mid = Math.round((totalW || (safeMin + safeMax)) * 0.5);
    if (!Number.isFinite(rawPx)) {
      return { intent: "resize", value: clamp(mid, safeMin, safeMax), label: "50% / 50%", snapping: false, tone: "neutral" };
    }
    if (rawPx < safeMin - 44) {
      return { intent: "edge-min", value: safeMin, label: "← Önizleme Odaklı", snapping: true, tone: "accent" };
    }
    if (rawPx > safeMax + 44) {
      return { intent: "edge-max", value: safeMax, label: "Sohbet Odaklı →", snapping: true, tone: "accent" };
    }
    if (mid >= safeMin && mid <= safeMax && Math.abs(rawPx - mid) <= 14) {
      return { intent: "center", value: mid, label: "50% / 50%", snapping: true, tone: "accent" };
    }
    const clamped = clamp(Math.round(rawPx), safeMin, safeMax);
    const pct = totalW > 0 ? Math.round((clamped / totalW) * 100) : 50;
    return { intent: "resize", value: clamped, label: `${pct}% / ${100 - pct}%`, snapping: false, tone: "neutral" };
  }

  function shouldCompactLeftForRight(viewportW) {
    const vw = Number.isFinite(viewportW) ? viewportW : 1280;
    return vw >= 821 && vw < 1340;
  }

  let snapPillEl = null;
  function showSnapPill(x, y, text, tone = "neutral") {
    const doc = root.document;
    if (!doc?.body || !text) return;
    if (!snapPillEl || !snapPillEl.isConnected) {
      snapPillEl = doc.createElement("div");
      snapPillEl.className = "ag-snap-pill";
      snapPillEl.setAttribute("aria-hidden", "true");
      doc.body.appendChild(snapPillEl);
    }
    snapPillEl.textContent = text;
    snapPillEl.dataset.tone = tone;
    const vw = root.innerWidth || 1024;
    const vh = root.innerHeight || 768;
    const px = clamp(Math.round(x || vw / 2), 84, Math.max(84, vw - 84));
    const py = clamp(Math.round((y || 72) - 28), 54, Math.max(54, vh - 48));
    snapPillEl.style.left = px + "px";
    snapPillEl.style.top = py + "px";
    snapPillEl.classList.add("on");
  }

  function hideSnapPill() {
    if (snapPillEl) snapPillEl.classList.remove("on");
  }

  const snapApi = {
    leftBounds,
    resolveLeftDrag,
    commitLeftSnap,
    rightBounds,
    resolveRightDrag,
    commitRightSnap,
    resolveSplitSnap,
    shouldCompactLeftForRight,
    showSnapPill,
    hideSnapPill
  };

  root.GitmappLayoutSnap = snapApi;
  root.GitmappGestures = {
    EDGE_PX,
    SWIPE_THRESHOLD,
    TWO_FINGER_SWIPE_PX,
    PINCH_LOCK_PX,
    clamp,
    clampRect,
    setGlobalDrag,
    classifyTwoFinger,
    classifyEdgeSwipe,
    canScrollHorizontally,
    attach,
    snap: snapApi
  };
})(window);
