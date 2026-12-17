/* Gitmapp v9.19.0 — Ekran Ortasından Parlayarak Dağılan Final Animasyonu & Mikro Başarı Motoru */
(function (global) {
  "use strict";

  var COLORS = ["#38BDF8", "#6366F1", "#34D399", "#FBBF24", "#F472B6", "#FFFFFF"];
  var lastCelebrateAt = 0;
  var activeOverlay = null;
  var activeRaf = 0;
  var prevFocus = null;

  function prefersReducedMotion() {
    try {
      return Boolean(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  }

  function ensureLiveRegion() {
    var live = document.getElementById("gmCelebrationLive");
    if (!live && document.body) {
      var label = document.createElement("p");
      label.className = "gm-cel-sr";
      label.textContent = "Başarı bildirimleri";
      live = document.createElement("div");
      live.id = "gmCelebrationLive";
      live.className = "gm-cel-sr";
      live.setAttribute("role", "status");
      live.setAttribute("aria-live", "polite");
      document.body.appendChild(label);
      document.body.appendChild(live);
    }
    return live;
  }

  function announce(text) {
    var msg = String(text || "").trim();
    if (!msg) return;
    try {
      if (typeof document.ariaNotify === "function") {
        document.ariaNotify(msg);
      }
    } catch {}
    var live = ensureLiveRegion();
    if (live) live.textContent = msg;
  }

  function drawFourPointStar(ctx, x, y, r, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    var inner = r * 0.32;
    for (var i = 0; i < 8; i++) {
      var rad = i % 2 === 0 ? r : inner;
      var ang = (i * Math.PI) / 4;
      var px = Math.cos(ang) * rad;
      var py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function runCanvasBurst(canvas, durationMs) {
    if (!canvas || prefersReducedMotion()) return function () {};
    var ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return function () {};

    var dpr = Math.min(2, Number(global.devicePixelRatio) || 1);
    var w = Math.max(320, global.innerWidth || 390);
    var h = Math.max(320, global.innerHeight || 720);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var cx = w / 2;
    var cy = h / 2;
    var maxReach = Math.hypot(cx, cy);
    var particles = [];
    var golden = 2.399963229728653;

    for (var i = 0; i < 78; i++) {
      var angle = i * golden + (Math.random() - 0.5) * 0.24;
      var speedBase = (maxReach * (0.28 + Math.random() * 0.85)) / 42;
      var shape = i % 3 === 0 ? "sparkle" : i % 3 === 1 ? "orb" : "ribbon";
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speedBase,
        vy: Math.sin(angle) * speedBase - (Math.random() * 1.4),
        size: shape === "sparkle" ? 5 + Math.random() * 6 : shape === "orb" ? 2.5 + Math.random() * 4.5 : 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.14,
        color: COLORS[i % COLORS.length],
        shape: shape,
        phase: Math.random() * Math.PI * 2,
        drag: 0.962 + Math.random() * 0.018,
      });
    }

    var start = performance.now();
    var total = Math.max(1800, Number(durationMs) || 2800);
    var stopped = false;

    function frame(now) {
      if (stopped) return;
      var elapsed = now - start;
      var p = elapsed / total;
      if (p >= 1) {
        ctx.clearRect(0, 0, w, h);
        activeRaf = 0;
        return;
      }

      ctx.clearRect(0, 0, w, h);
      var globalFade = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1;

      for (var j = 0; j < particles.length; j++) {
        var pt = particles[j];
        pt.vx *= pt.drag;
        pt.vy = pt.vy * pt.drag + 0.045;
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.rot += pt.vr;

        var shimmer = 0.7 + 0.3 * Math.sin(elapsed * 0.012 + pt.phase);
        var alpha = Math.max(0, Math.min(1, globalFade * shimmer));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;

        if (pt.shape === "sparkle") {
          drawFourPointStar(ctx, pt.x, pt.y, pt.size, pt.rot);
        } else if (pt.shape === "orb") {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillRect(-pt.size, -1.6, pt.size * 2, 3.2);
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      activeRaf = requestAnimationFrame(frame);
    }

    activeRaf = requestAnimationFrame(frame);
    return function stopBurst() {
      stopped = true;
      if (activeRaf) {
        cancelAnimationFrame(activeRaf);
        activeRaf = 0;
      }
      try {
        ctx.clearRect(0, 0, w, h);
      } catch {}
    };
  }

  function close() {
    if (!activeOverlay) return;
    var overlay = activeOverlay;
    activeOverlay = null;
    if (overlay._stopBurst) {
      try { overlay._stopBurst(); } catch {}
    }
    if (overlay._escHandler) {
      document.removeEventListener("keydown", overlay._escHandler, true);
    }
    overlay.classList.remove("is-open");
    try {
      if (typeof overlay.close === "function" && overlay.open) {
        overlay.close();
      } else {
        overlay.removeAttribute("open");
      }
    } catch {}
    setTimeout(function () {
      try { overlay.remove(); } catch {}
    }, 360);
    if (prevFocus && typeof prevFocus.focus === "function") {
      try { prevFocus.focus({ preventScroll: true }); } catch {}
    }
    prevFocus = null;
  }

  function celebrate(opts) {
    if (!document || !document.body) return null;
    var cfg = opts && typeof opts === "object" ? opts : {};
    var now = Date.now();
    if (!cfg.force && now - lastCelebrateAt < 1200 && activeOverlay) {
      return activeOverlay;
    }
    lastCelebrateAt = now;
    if (activeOverlay) close();

    prevFocus = document.activeElement;
    var overlay = document.createElement("dialog");
    overlay.className = "gm-cel-overlay";
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "gmCelTitle");
    overlay.addEventListener("cancel", function (e) {
      e.preventDefault();
      close();
    });

    var core = document.createElement("div");
    core.className = "gm-cel-core-burst";
    core.setAttribute("aria-hidden", "true");
    var ring1 = document.createElement("div");
    ring1.className = "gm-cel-ring is-r1";
    ring1.setAttribute("aria-hidden", "true");
    var ring2 = document.createElement("div");
    ring2.className = "gm-cel-ring is-r2";
    ring2.setAttribute("aria-hidden", "true");

    var canvas = document.createElement("canvas");
    canvas.className = "gm-cel-canvas";
    canvas.setAttribute("aria-hidden", "true");

    var card = document.createElement("article");
    card.className = "gm-cel-card";

    var closeX = document.createElement("button");
    closeX.type = "button";
    closeX.className = "gm-cel-close-x";
    closeX.setAttribute("aria-label", "Kutlamayı kapat");
    closeX.textContent = "✕";
    closeX.addEventListener("click", close);
    card.appendChild(closeX);

    var crest = document.createElement("div");
    crest.className = "gm-cel-crest";
    crest.setAttribute("aria-hidden", "true");
    crest.innerHTML = '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M5 19l1.2 2.4L8.6 22.6 6.2 23.8"/></svg>';
    card.appendChild(crest);

    var headlineText = cfg.headline || "Hazır ve Çalışıyor!";
    var headBadge = document.createElement("span");
    headBadge.className = "gm-cel-headline";
    headBadge.textContent = "✦ " + headlineText;
    card.appendChild(headBadge);

    var titleEl = document.createElement("h2");
    titleEl.id = "gmCelTitle";
    titleEl.className = "gm-cel-title";
    titleEl.textContent = cfg.title || "Yeni Modülün Teslim Edildi";
    card.appendChild(titleEl);

    if (cfg.subtitle) {
      var subEl = document.createElement("p");
      subEl.className = "gm-cel-sub";
      subEl.textContent = cfg.subtitle;
      card.appendChild(subEl);
    }

    var badges = Array.isArray(cfg.badges) && cfg.badges.length
      ? cfg.badges
      : ["Arka Plan Aktif", "5/5 Test Geçti", "Kullanıma Hazır"];
    var badgesRow = document.createElement("div");
    badgesRow.className = "gm-cel-badges";
    badges.slice(0, 4).forEach(function (b) {
      var sp = document.createElement("span");
      sp.className = "gm-cel-badge";
      sp.textContent = "✓ " + String(b);
      badgesRow.appendChild(sp);
    });
    card.appendChild(badgesRow);

    if (Array.isArray(cfg.unlockedMilestones) && cfg.unlockedMilestones.length) {
      var msBox = document.createElement("div");
      msBox.className = "gm-cel-milestones";
      var msKicker = document.createElement("span");
      msKicker.className = "gm-cel-ms-kicker";
      msKicker.textContent = "★ YENİ BAŞARI AÇILDI";
      msBox.appendChild(msKicker);
      cfg.unlockedMilestones.slice(0, 2).forEach(function (ms) {
        var row = document.createElement("div");
        row.className = "gm-cel-ms-item";
        var nm = document.createElement("span");
        nm.textContent = ms.title || "Başarı";
        var tag = document.createElement("small");
        tag.textContent = "Tamamlandı";
        row.appendChild(nm);
        row.appendChild(tag);
        msBox.appendChild(row);
      });
      card.appendChild(msBox);
    }

    var acts = document.createElement("div");
    acts.className = "gm-cel-actions";

    var priBtn = document.createElement("button");
    priBtn.type = "button";
    priBtn.className = "gm-cel-btn-pri";
    priBtn.textContent = cfg.primaryLabel || "Hemen Kullan";
    priBtn.addEventListener("click", function () {
      var fn = cfg.onPrimary;
      close();
      if (typeof fn === "function") fn();
    });
    acts.appendChild(priBtn);

    if (cfg.secondaryLabel !== false) {
      var secBtn = document.createElement("button");
      secBtn.type = "button";
      secBtn.className = "gm-cel-btn-sec";
      secBtn.textContent = cfg.secondaryLabel || "Kapat";
      secBtn.addEventListener("click", function () {
        var fn = cfg.onSecondary;
        close();
        if (typeof fn === "function") fn();
      });
      acts.appendChild(secBtn);
    }

    card.appendChild(acts);
    overlay.appendChild(core);
    overlay.appendChild(ring1);
    overlay.appendChild(ring2);
    overlay.appendChild(canvas);
    overlay.appendChild(card);

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });

    overlay._escHandler = function (e) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", overlay._escHandler, true);

    document.body.appendChild(overlay);
    activeOverlay = overlay;

    try {
      if (typeof overlay.showModal === "function") {
        overlay.showModal();
      } else {
        overlay.setAttribute("open", "");
      }
    } catch {
      try { overlay.setAttribute("open", ""); } catch {}
    }
    overlay.classList.add("is-open");

    overlay._stopBurst = runCanvasBurst(canvas, cfg.durationMs || 2800);
    announce((cfg.headline || "Hazır!") + " " + (cfg.title || "") + " " + (cfg.subtitle || ""));

    requestAnimationFrame(function () {
      try { priBtn.focus({ preventScroll: true }); } catch {}
    });

    return overlay;
  }

  function sparkleAt(targetEl) {
    if (!document || !document.body || prefersReducedMotion()) return;
    var rect = targetEl && typeof targetEl.getBoundingClientRect === "function"
      ? targetEl.getBoundingClientRect()
      : { left: (global.innerWidth || 390) / 2, top: (global.innerHeight || 720) / 2, width: 0, height: 0 };
    var ox = rect.left + rect.width / 2;
    var oy = rect.top + rect.height / 2;

    var layer = document.createElement("div");
    layer.className = "gm-micro-spark-layer";
    layer.setAttribute("aria-hidden", "true");

    for (var i = 0; i < 10; i++) {
      var sp = document.createElement("span");
      sp.className = "gm-micro-spark";
      var ang = (i * Math.PI * 2) / 10 + (Math.random() - 0.5) * 0.3;
      var dist = 24 + Math.random() * 44;
      sp.style.left = ox + "px";
      sp.style.top = oy + "px";
      sp.style.background = COLORS[i % COLORS.length];
      sp.style.setProperty("--tx", Math.round(Math.cos(ang) * dist) + "px");
      sp.style.setProperty("--ty", Math.round(Math.sin(ang) * dist - 14) + "px");
      layer.appendChild(sp);
    }

    document.body.appendChild(layer);
    setTimeout(function () {
      try { layer.remove(); } catch {}
    }, 750);
  }

  function milestoneToast(title, detail) {
    if (!document || !document.body) return null;
    var banner = document.createElement("div");
    banner.className = "gm-milestone-banner";
    banner.setAttribute("role", "status");

    var copy = document.createElement("div");
    copy.className = "gm-milestone-banner-copy";
    var st = document.createElement("strong");
    st.textContent = "★ " + (title || "Başarı Açıldı");
    copy.appendChild(st);
    if (detail) {
      var dt = document.createElement("span");
      dt.textContent = detail;
      copy.appendChild(dt);
    }
    banner.appendChild(copy);

    var closeB = document.createElement("button");
    closeB.type = "button";
    closeB.className = "gm-milestone-close";
    closeB.setAttribute("aria-label", "Bildirimi kapat");
    closeB.textContent = "✕";
    var remove = function () {
      try { banner.remove(); } catch {}
    };
    closeB.addEventListener("click", remove);
    banner.appendChild(closeB);

    document.body.appendChild(banner);
    announce((title || "Başarı") + (detail ? ": " + detail : ""));
    setTimeout(remove, 4500);
    return banner;
  }

  function createBuildStepper(containerEl, stepsInput, title) {
    if (!containerEl) return { advance: function () {}, complete: function () {}, clear: function () {} };
    var steps = Array.isArray(stepsInput) && stepsInput.length ? stepsInput : [
      "İhtiyacını anlıyorum",
      "Veritabanı ve arka plan kuruluyor",
      "Ekran, örnek veriler ve kurallar hazırlanıyor",
      "5/5 otomatik test ve teslim",
    ];

    var box = document.createElement("div");
    box.className = "gm-build-stepper";
    var head = document.createElement("div");
    head.className = "gm-build-stepper-head";
    var hTitle = document.createElement("strong");
    hTitle.textContent = title || "Modülün Uçtan Uca Kuruluyor";
    var badge = document.createElement("span");
    badge.className = "gm-build-stepper-badge";
    badge.textContent = "Hazırlanıyor";
    head.appendChild(hTitle);
    head.appendChild(badge);
    box.appendChild(head);

    var list = document.createElement("ol");
    list.className = "gm-build-steps";
    var rows = steps.map(function (label, idx) {
      var li = document.createElement("li");
      li.className = "gm-build-step" + (idx === 0 ? " is-active" : "");
      var dot = document.createElement("span");
      dot.className = "gm-build-dot";
      dot.textContent = String(idx + 1);
      var txt = document.createElement("span");
      txt.textContent = typeof label === "string" ? label : (label.label || "");
      li.appendChild(dot);
      li.appendChild(txt);
      list.appendChild(li);
      return { li: li, dot: dot };
    });
    box.appendChild(list);
    containerEl.replaceChildren(box);

    function advance(activeIdx) {
      rows.forEach(function (r, idx) {
        r.li.classList.remove("is-active", "is-done");
        if (idx < activeIdx) {
          r.li.classList.add("is-done");
          r.dot.textContent = "✓";
        } else if (idx === activeIdx) {
          r.li.classList.add("is-active");
          r.dot.textContent = String(idx + 1);
        } else {
          r.dot.textContent = String(idx + 1);
        }
      });
    }

    function complete() {
      badge.textContent = "Hazır ✓";
      rows.forEach(function (r) {
        r.li.classList.remove("is-active");
        r.li.classList.add("is-done");
        r.dot.textContent = "✓";
      });
    }

    function clear() {
      try { box.remove(); } catch {}
    }

    return { advance: advance, complete: complete, finish: complete, clear: clear, element: box };
  }

  global.GitmappCelebration = {
    celebrate: celebrate,
    sparkleAt: sparkleAt,
    milestoneToast: milestoneToast,
    createBuildStepper: createBuildStepper,
    announce: announce,
    close: close,
  };
})(typeof window === "undefined" ? globalThis : window);
