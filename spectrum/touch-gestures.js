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

  // Active page/modal gesture context registry (e.g. Saha Satış, Saha Kontrol Merkezi)
  let activeContext = null;
  function setContext(ctx) {
    if (!ctx || typeof ctx !== "object") return;
    activeContext = ctx;
  }
  function clearContext(id) {
    if (!id || activeContext?.id === id) activeContext = null;
  }
  function getContext() {
    return activeContext;
  }

  function canScrollHorizontally(target, dx) {
    let el = target instanceof Element ? target : target?.parentElement;
    while (el && el !== root.document?.body) {
      if (el.matches?.('input[type="range"],[role="slider"],.ag-resize-handle,.ag-side-resize,.studio-resizer,.ds-inspector-resize,.gm-dc-viewport')) {
        return true;
      }
      const style = root.getComputedStyle?.(el);
      if (style && /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth + 4) {
        if (typeof dx === "number" && dx !== 0) {
          const sl = Number(el.scrollLeft) || 0;
          const cw = Number(el.clientWidth) || 0;
          const sw = Number(el.scrollWidth) || 0;
          if (dx > 0 && sl <= 1) {
            el = el.parentElement;
            continue;
          }
          if (dx < 0 && sl + cw >= sw - 2) {
            el = el.parentElement;
            continue;
          }
        }
        return true;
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
      const swipingDialogs = doc.querySelectorAll?.("dialog.gm-swiping") || [];
      for (const dlg of swipingDialogs) {
        dlg.style.removeProperty("transform");
        dlg.classList.remove("gm-swiping");
      }
    }

    const peekContextualPage = (dir) => activeContext?.peekTab ? activeContext.peekTab(dir) : callbacks.peekPage?.(dir);
    const switchContextualPage = (dir) => activeContext?.switchTab ? activeContext.switchTab(dir) : callbacks.switchPage?.(dir);
    const hasEdgeBack = () => Boolean(activeContext?.onBack || callbacks.canEdgeBack?.());
    const getBackLabel = () => (typeof activeContext?.backLabel === "function" ? activeContext.backLabel() : activeContext?.backLabel) || callbacks.backEdgeLabel?.() || "Geri";
    const triggerEdgeBack = () => {
      if (activeContext?.onBack) return activeContext.onBack();
      return callbacks.goBack?.();
    };
    const isRightOpenNow = () => activeContext?.isRightOpen ? !!activeContext.isRightOpen() : !!callbacks.isRightOpen?.();
    const getRightLabel = () => (typeof activeContext?.rightLabel === "function" ? activeContext.rightLabel() : activeContext?.rightLabel) || callbacks.rightEdgeLabel?.() || "Panel";
    const openRightNow = () => activeContext?.onRightEdge ? activeContext.onRightEdge() : callbacks.openRightEdge?.();
    const closeRightNow = () => activeContext?.closeRight ? activeContext.closeRight() : callbacks.closeRight?.();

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
      const target = e.target;
      const n = e.touches?.length || 0;
      const openDialog = target?.closest?.("dialog[open]");
      if (openDialog && n === 1) {
        const t = e.touches[0];
        const vw = root.innerWidth || 390;
        const inBlocked = !!target?.closest?.("input,textarea,select,iframe,[contenteditable=true],[role=slider]");
        if (inBlocked) { one = null; two = null; return; }
        const dlgRect = openDialog.getBoundingClientRect?.() || { top: 0 };
        const inHandle = !!target?.closest?.(".fs-sheet-handle");
        const inHeader = !!target?.closest?.(".fs-modal-head, .fs-sheet-handle, [data-swipe-dismiss], .dlg-head, .modal-head, .gm-sheet-head");
        const inTopStrip = t.clientY - dlgRect.top <= 48 && !target?.closest?.("button,a");
        if (inHandle || inHeader || inTopStrip) {
          one = { mode: "dismiss-dialog", dialogEl: openDialog, x0: t.clientX, y0: t.clientY, dx: 0, dy: 0, vw, target, at: performance.now(), active: false };
          two = null;
          return;
        }
        if (t.clientX <= EDGE_PX) {
          one = { mode: "dismiss-dialog-edge", dialogEl: openDialog, x0: t.clientX, y0: t.clientY, dx: 0, dy: 0, vw, target, at: performance.now(), active: false };
          two = null;
          return;
        }
        one = null; two = null; return;
      }

      if (isBlockedByModal(target)) { one = null; two = null; return; }
      if (n === 2) {
        one = null;
        hideEdges();
        const pair = touchPair(e.touches);
        const canvasEl = target?.closest?.(".ds-board, .ws-prev, .studio-stage, .fs-canvas-stage");
        two = {
          ...pair,
          at: performance.now(),
          locked: null, // "pinch" | "swipe"
          inCanvas: !!canvasEl,
          canvasKind: target?.closest?.(".ds-board") ? "design" : target?.closest?.(".fs-canvas-stage") ? "field-preview" : canvasEl ? "preview" : null,
          lastScale: 1
        };
        return;
      }
      if (n !== 1) { one = null; two = null; hideEdges(); return; }
      const t = e.touches[0];
      const vw = root.innerWidth || 390;
      const inMobileNav = !!target?.closest?.("#mobile-navigation, .sheet-bg");
      const inDesktopSide = !!target?.closest?.("#workspace-navigation");
      const inRightPanel = !!target?.closest?.(".ag-right-panel");
      const inInspector = !!target?.closest?.("#scene-inspector");
      const inBottomBar = !!target?.closest?.(".bnav, .fs-mobile-bnav");
      const inInput = !!target?.closest?.("input,textarea,select,[contenteditable=true]");
      const inManualControl = !!target?.closest?.(
        ".sidebar-toggle, .work-mobile, .ag-side-resize, .ag-resize-handle, .gm-drawer-resize, .studio-resizer, .ds-inspector-resize, .tb-toggle, .ag-right-trigger, .desktop-nav-rail button, .work-bar button:not([role=tab]), [role=slider], .ds-board, .gm-dc-viewport, canvas, iframe"
      );
      if (inManualControl) { one = null; return; }
      if (inInput || root.getSelection?.()?.isCollapsed === false) { one = null; return; }

      const tabBar = target?.closest?.(".gm-top-tabs, .studio-workspace-bar, .fs-studio-nav, .fs-tabs, .gm-acs-tabs, .kat-tabs, .git8-nav");
      const interactive = target?.closest?.("button,a,summary,label,pre,code,[draggable=true],[role=button],[role=tab]");
      let mode = null;
      if (inMobileNav || (inDesktopSide && !callbacks.isLeftClosed?.())) {
        mode = "close-left";
      } else if (inRightPanel && isRightOpenNow()) {
        mode = "close-right";
      } else if (inInspector && callbacks.isInspectorOpen?.()) {
        mode = "close-inspector";
      } else if (inBottomBar) {
        // iPhone-style single-finger swipe on bottom bar to switch pages smoothly with one hand
        mode = "bar-page-swipe";
      } else if (t.clientX <= EDGE_PX && hasEdgeBack()) {
        mode = "edge-back";
      } else if (t.clientX <= EDGE_PX && callbacks.isLeftClosed?.()) {
        mode = "edge-left";
      } else if (t.clientX >= vw - EDGE_PX && !isRightOpenNow()) {
        mode = "edge-right";
      } else if (tabBar && (!interactive || interactive.matches("[role=tab]"))) {
        mode = "bar-page-swipe";
      } else if (!interactive && target?.closest?.("#studio-workspace-pane")) {
        if (target.closest(".studio-pane") && isRightOpenNow()) mode = "close-right";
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
          const preview = peekContextualPage(res.dir);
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
        if (one.mode === "dismiss-dialog") {
          if (dy > 14 && dy > Math.abs(dx) * 1.15) {
            one.active = true;
            one.vertical = true;
          } else if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy)) {
            one = null;
            hideEdges();
            return;
          } else {
            return;
          }
        } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.1) {
          if (one.mode === "close-inspector" && dy > 20 && one.target?.closest?.(".ds-panel-head")) {
            one.active = true;
            one.vertical = true;
          } else {
            one = null;
            hideEdges();
            return;
          }
        } else if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          if (one.mode !== "edge-back" && one.mode !== "dismiss-dialog-edge" && canScrollHorizontally(one.target, dx)) {
            one = null;
            hideEdges();
            return;
          }
          one.active = true;
        } else {
          return;
        }
      }

      if (one.mode === "dismiss-dialog" && dy > 0) {
        if (!reduced() && one.dialogEl) {
          one.dialogEl.classList.add("gm-swiping");
          one.dialogEl.style.transform = `translate3d(0,${Math.max(0, Math.round(dy))}px,0)`;
        }
        if (dy >= 72) showHud("Bırak · Kapat", "Aşağı kaydır");
      } else if (one.mode === "dismiss-dialog-edge" && dx > 0) {
        const p = clamp(dx / 108, 0, 1);
        edgeLeft.dataset.on = "1";
        edgeLeft.style.setProperty("--ep-p", p.toFixed(3));
        edgeLeft.querySelector(".gm-ep-txt").textContent = p >= 0.48 ? "Bırak · Kapat" : "← Kapat";
      } else if (one.mode === "bar-page-swipe" && Math.abs(dx) > 22) {
        const dir = dx < 0 ? 1 : -1;
        const preview = peekContextualPage(dir);
        if (preview) showHud(dir > 0 ? `${preview} →` : `← ${preview}`, "Sayfa geçişi · bırak");
      } else if (one.mode === "edge-back" && dx > 0) {
        const p = clamp(dx / 108, 0, 1);
        const label = getBackLabel();
        edgeLeft.dataset.on = "1";
        edgeLeft.style.setProperty("--ep-p", p.toFixed(3));
        edgeLeft.querySelector(".gm-ep-txt").textContent = p >= 0.48 ? `Bırak · ${label}` : `← ${label}`;
      } else if (one.mode === "edge-left" && dx > 0) {
        const p = clamp(dx / 108, 0, 1);
        edgeLeft.dataset.on = "1";
        edgeLeft.style.setProperty("--ep-p", p.toFixed(3));
        edgeLeft.querySelector(".gm-ep-txt").textContent = p >= 0.48 ? "Bırak · Menü" : "Menü";
      } else if (one.mode === "edge-right" && dx < 0) {
        const p = clamp(-dx / 108, 0, 1);
        const label = getRightLabel();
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
          const switched = switchContextualPage(dir);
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
      const vy = g.dy / dt;
      hideEdges();

      if (!g.active) return;
      if (e.cancelable) e.preventDefault();

      if (g.mode === "dismiss-dialog" && (g.dy >= 72 || (g.dy >= 40 && vy > 0.42))) {
        g.dialogEl?.close?.();
        haptic(6);
        callbacks.track?.("gesture", { query: "swipe-close-dialog" });
      } else if (g.mode === "dismiss-dialog-edge" && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))) {
        g.dialogEl?.close?.();
        haptic(6);
        callbacks.track?.("gesture", { query: "edge-close-dialog" });
      } else if (g.mode === "bar-page-swipe" && (Math.abs(g.dx) >= 48 || (Math.abs(g.dx) >= 28 && Math.abs(vx) > 0.35))) {
        const dir = g.dx < 0 ? 1 : -1;
        const switched = switchContextualPage(dir);
        if (switched) {
          haptic(10);
          showHud(dir > 0 ? `${switched} →` : `← ${switched}`, "Kaydırarak geçiş");
          callbacks.track?.("gesture", { query: "bar-page:" + (dir > 0 ? "next" : "prev") });
        }
      } else if (g.mode === "edge-back" && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))) {
        const label = getBackLabel();
        haptic(8);
        triggerEdgeBack();
        showHud("← " + label, "Geri kaydırma");
        callbacks.track?.("gesture", { query: "edge-back" });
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
        openRightNow();
        callbacks.track?.("gesture", { query: "edge-open-right" });
      } else if (g.mode === "close-right" && (g.dx >= SWIPE_THRESHOLD || (g.dx >= 32 && vx > 0.32))) {
        haptic(6);
        closeRightNow();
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

    // Keyboard equivalent for page switching, back navigation & panel controls
    function onKeyDown(e) {
      if (e.defaultPrevented || !e.altKey) return;
      if (e.target?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      if (!e.shiftKey && !e.ctrlKey && !e.metaKey && e.key === "ArrowLeft" && hasEdgeBack()) {
        const label = getBackLabel();
        e.preventDefault();
        triggerEdgeBack();
        showHud("← " + label, "Alt+Sol Ok");
        return;
      }
      if (!e.shiftKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const switched = switchContextualPage(dir);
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
    const min = 320;
    const safeDockMax = Math.max(min, vw - navW - 300);
    const max = docked
      ? Math.max(min, Math.min(Math.round(vw * 0.72), safeDockMax))
      : Math.max(min, Math.round(vw * 0.78));
    const defaultW = clamp(Math.round(vw * 0.48), Math.min(380, max), Math.min(680, max));
    const wideAllowed = !docked || vw >= 1024;
    const wideW = Math.min(Math.round(vw * 0.72), Math.max(max, 760));
    const closeBelow = 240;
    const closeMidpoint = Math.round((closeBelow + min) / 2);
    const wideAbove = Math.max(max + 36, Math.round(vw * 0.66));
    return { min, defaultW, max, wideW, wideAllowed, closeBelow, closeMidpoint, wideAbove };
  }

  function resolveRightDrag(rawW, viewportW, opts = {}) {
    const b = rightBounds(viewportW, opts);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    const dx = Number.isFinite(opts.dx) ? opts.dx : 0;
    if (raw < b.closeMidpoint || dx >= 130) {
      const preview = Math.max(240, Math.round(240 + Math.max(0, raw - 200) * 0.55));
      return { intent: "close", previewWidth: preview, label: "Kapat →", snapping: true, dim: true, tone: "warn" };
    }
    if (raw < b.min) {
      return { intent: "min", previewWidth: b.min, label: `${b.min}px · Min`, snapping: true, dim: false, tone: "accent" };
    }
    if (raw > b.wideAbove && b.wideAllowed) {
      const preview = Math.min(b.wideW + 14, Math.round(b.max + (raw - b.max) * 0.45));
      return { intent: "wide", previewWidth: preview, label: "Geniş görünüm", snapping: true, dim: false, tone: "accent" };
    }
    if (raw > b.max) {
      const preview = Math.min(b.max + 14, Math.round(b.max + (raw - b.max) * 0.14));
      return { intent: "max", previewWidth: preview, label: opts.docked ? `${b.max}px · Orta alan koruması` : `${b.max}px · Maks`, snapping: true, dim: false, tone: "accent" };
    }
    if (Math.abs(raw - b.defaultW) <= 12) {
      return { intent: "default", previewWidth: b.defaultW, label: `${b.defaultW}px · Yarım`, snapping: true, dim: false, tone: "accent" };
    }
    const px = Math.round(raw);
    return { intent: "resize", previewWidth: px, label: `${px}px`, snapping: false, dim: false, tone: "neutral" };
  }

  function commitRightSnap(rawW, viewportW, opts = {}) {
    const b = rightBounds(viewportW, opts);
    const raw = Number.isFinite(rawW) ? rawW : b.defaultW;
    const dx = Number.isFinite(opts.dx) ? opts.dx : 0;
    if (raw < b.closeMidpoint || dx >= 130) {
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
    return vw >= 821 && vw < 1440;
  }

  function canFitThreePanes(viewportW, opts = {}) {
    const vw = Number.isFinite(viewportW) && viewportW > 0 ? viewportW : 1280;
    const leftW = Number.isFinite(opts.leftWidth) && opts.leftWidth > 0 ? opts.leftWidth : 260;
    const rightW = Number.isFinite(opts.rightWidth) && opts.rightWidth > 0 ? opts.rightWidth : Math.round(vw * 0.48);
    const minCenterW = Number.isFinite(opts.minCenterWidth) && opts.minCenterWidth > 0 ? opts.minCenterWidth : 480;
    return vw >= 1440 && (vw - leftW - rightW) >= minCenterW;
  }

  function evaluatePanelCoordination(state = {}) {
    const vw = Number.isFinite(state.viewportW) && state.viewportW > 0 ? state.viewportW : 1280;
    const leftOpen = !!state.leftOpen;
    const rightOpen = !!state.rightOpen;
    const studioSplitOpen = !!state.studioSplitOpen;
    const trigger = state.trigger || "sync";
    const fitsThree = canFitThreePanes(vw, { leftWidth: state.leftWidth, rightWidth: state.rightWidth });
    const closeRightWebForSplit = !!(studioSplitOpen && rightOpen);
    const hasRight = rightOpen || studioSplitOpen;
    const collapseLeft = !!(leftOpen && !fitsThree && hasRight && trigger !== "left-open");
    const closeRight = !!(trigger === "left-open" && leftOpen && !fitsThree && hasRight);
    const overlayLeft = !!(leftOpen && !fitsThree && hasRight);
    return { fitsThree, collapseLeft, closeRight, closeRightWebForSplit, overlayLeft };
  }

  const EMPTY_TAP_CHROME_SEL = ".work-bar, #workspace-navigation, .desktop-nav-rail, #mobile-navigation, .bnav, dialog[open], [role='dialog'], [role='menu'], [role='listbox'], .ccpop, .smenu, .composer-menu, .ag-cap-backdrop, .ag-reference-backdrop, .ws-in, .cp-in, .prompt-editor, .home-reference-composer, .gm-dot-composer, .ka-prompt, .ag-resize-handle, .studio-resizer, .ag-side-resize, .ag-rail-resize, .gm-drawer-resize, .gm-studio-live-dock, .gm-studio-cap-pill, .nx-sugg, .sugg, .gm-scroll-down";
  const EMPTY_TAP_CONTENT_SEL = "button, a, input, textarea, select, label, summary, details, [role='button'], [role='tab'], [role='menuitem'], [role='switch'], [contenteditable='true'], .studio-message-text, .studio-message, .cp-m, .cp-u, .studio-request, .studio-response, .gm-dot-msg, .todo-card, .plan-card, .gm-ws-empty-stage, .gm-start-mode-pills, .studio-resume, .chat-fresh, p, li, h1, h2, h3, h4, h5, h6, pre, code, blockquote, table, img, video, svg, canvas, iframe";
  const EMPTY_TAP_SURFACE_SEL = ".ag-right-backdrop, .main, .view-in, .ws, .ws-grid, .ws-chat, .ws-msgs, .cp, .cp-msgs, .home-reference, .home-reference-hero, .studio-room-start, .app.work-shell";

  function isEmptySpaceTapTarget(target, opts = {}) {
    if (!target || typeof target !== "object") return false;
    const isEl = (typeof Element !== "undefined" && target instanceof Element) || (target.nodeType === 1 && typeof target.closest === "function" && typeof target.matches === "function");
    if (!isEl) return false;
    const panelSelector = opts.panelSelector || ".ag-right-panel";
    if (panelSelector && target.closest(panelSelector)) return false;
    if (target.closest(EMPTY_TAP_CHROME_SEL)) return false;
    if (target.closest(EMPTY_TAP_CONTENT_SEL)) return false;
    return target.matches(EMPTY_TAP_SURFACE_SEL) || !String(target.textContent || "").trim();
  }

  function attachEmptySpaceDismiss({ panelSelector = ".ag-right-panel", onDismiss, enabled = () => true } = {}) {
    const doc = root.document;
    if (!doc || typeof onDismiss !== "function") return () => {};
    let down = null;
    let multiTouch = false;

    const onTouchStart = (e) => {
      if (e.touches && e.touches.length > 1) {
        multiTouch = true;
        down = null;
      }
    };
    const onPointerDown = (e) => {
      if (!enabled()) { down = null; return; }
      if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) { down = null; return; }
      if (multiTouch) { down = null; return; }
      down = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        t: e.timeStamp || Date.now(),
        target: e.target
      };
    };
    const onPointerCancel = () => {
      down = null;
      multiTouch = false;
    };
    const onPointerUp = (e) => {
      const start = down;
      const wasMulti = multiTouch;
      down = null;
      multiTouch = false;
      if (!start || wasMulti || e.pointerId !== start.id) return;
      if (!enabled()) return;
      const dx = (e.clientX || 0) - (start.x || 0);
      const dy = (e.clientY || 0) - (start.y || 0);
      const dt = (e.timeStamp || Date.now()) - start.t;
      if (Math.hypot(dx, dy) >= 10 || dt >= 450) return;
      try {
        if (String(root.getSelection?.()?.toString() || "").trim()) return;
      } catch {}
      if (!isEmptySpaceTapTarget(start.target, { panelSelector })) return;
      if (!isEmptySpaceTapTarget(e.target, { panelSelector })) return;
      onDismiss(e);
    };

    doc.addEventListener("touchstart", onTouchStart, { passive: true, capture: true });
    doc.addEventListener("pointerdown", onPointerDown, true);
    doc.addEventListener("pointerup", onPointerUp, true);
    doc.addEventListener("pointercancel", onPointerCancel, true);
    return () => {
      doc.removeEventListener("touchstart", onTouchStart, true);
      doc.removeEventListener("pointerdown", onPointerDown, true);
      doc.removeEventListener("pointerup", onPointerUp, true);
      doc.removeEventListener("pointercancel", onPointerCancel, true);
    };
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
    canFitThreePanes,
    evaluatePanelCoordination,
    isEmptySpaceTapTarget,
    attachEmptySpaceDismiss,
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
    setContext,
    clearContext,
    getContext,
    classifyTwoFinger,
    classifyEdgeSwipe,
    canScrollHorizontally,
    attach,
    snap: snapApi
  };
})(window);
