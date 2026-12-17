/* Gitmapp Agent OS — Apple SpringBoard & Interactive Mini-App Runtime (v9.4.0) */
(function (global) {
  "use strict";

  var OS_ICON_PATHS = {
    sparkles: ["M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z", "M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"],
    mail: ["M3 6h18v12H3z", "M3 7l9 6 9-6"],
    activity: ["M4 12h4l2.5-6 3 12 2.5-6H20"],
    note: ["M7 4h10a2 2 0 0 1 2 2v12l-4 3H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z", "M9 9h6", "M9 13h6", "M9 17h4"],
    users: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
    chart: ["M4 19h16", "M7 15v-4", "M12 15V7", "M17 15v-6"],
    box: ["M21 8l-9-5-9 5v8l9 5 9-5z", "M3.3 8.2L12 13l8.7-4.8", "M12 13v8.5"],
    calendar: ["M4 6h16v14H4z", "M8 3v4", "M16 3v4", "M4 10h16"],
    check: ["M9 11l3 3L22 4", "M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"],
    grid: ["M4 4h6v6H4z", "M14 4h6v6h-6z", "M4 14h6v6H4z", "M14 14h6v6h-6z"],
    plus: ["M12 5v14", "M5 12h14"],
    settings: ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.79 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"],
    image: ["M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z", "M8.5 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z", "M21 15l-5-5L5 20"],
    globe: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"],
    heart: ["M12 21s-7-4.5-9.2-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 21.2 12C19 16.5 12 21 12 21z"],
    gamepad: ["M6 11h4", "M8 9v4", "M15 12h.01", "M18 10h.01", "M5 7h14a3 3 0 0 1 3 3l-.8 5.2A3 3 0 0 1 18.2 18c-1.4 0-2.5-.9-3-2H8.8c-.5 1.1-1.6 2-3 2a3 3 0 0 1-3-2.8L2 10a3 3 0 0 1 3-3z"],
    wallet: ["M3 7h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z", "M16 13h5"],
    book: ["M4 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z", "M20 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"],
    back: ["M15 18l-6-6 6-6"]
  };

  var OS_COLORS = ["#0ea5e9", "#2563eb", "#7c3aed", "#10b981", "#f59e0b", "#f43f5e", "#06b6d4", "#ec4899"];
  var PICKABLE_ICONS = ["users", "chart", "box", "calendar", "check", "grid", "mail", "sparkles", "image", "globe", "heart", "gamepad", "wallet", "book"];
  var STATUS_LABELS = {
    acik: "Açık",
    tamamlandi: "Tamamlandı",
    acil: "Acil",
    kapali: "Kapalı",
    kazanildi: "Kazanıldı"
  };

  function el(tag, cls, txt) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (txt !== undefined && txt !== null) n.textContent = String(txt);
    return n;
  }

  function makeSvg(name, size) {
    var paths = OS_ICON_PATHS[name] || OS_ICON_PATHS.grid;
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", String(size || 24));
    svg.setAttribute("height", String(size || 24));
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2.1");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    paths.forEach(function (d) {
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      svg.appendChild(p);
    });
    return svg;
  }

  function squircleBg(hex) {
    var c = /^#[0-9a-f]{3,6}$/i.test(String(hex || "")) ? hex : "#2563eb";
    return "linear-gradient(155deg, color-mix(in srgb, " + c + " 82%, #ffffff 18%) 0%, " + c + " 58%, color-mix(in srgb, " + c + " 78%, #020617 22%) 100%)";
  }

  function formatKurus(kurus) {
    var num = Number(kurus) || 0;
    if (!num) return "";
    try {
      return (num / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺";
    } catch {
      return (num / 100).toFixed(2) + " ₺";
    }
  }

  function isDoneStatus(st) {
    var s = String(st || "").toLocaleLowerCase("tr");
    return s === "tamamlandi" || s === "tamamlandı" || s === "kapali" || s === "kapalı" || s === "kazanildi" || s === "kazanıldı";
  }

  function formatStatusLabel(st) {
    var low = String(st || "acik").toLocaleLowerCase("tr");
    return STATUS_LABELS[low] || String(st || "Açık");
  }

  function init(ctx) {
    var B = ctx.B;
    var state = ctx.state;
    var apiReq = ctx.apiReq;
    var showToast = ctx.showToast;
    var sendPrompt = ctx.sendPrompt;
    var startLiveVoice = ctx.startLiveVoice;
    var switchView = ctx.switchView;
    var refreshHome = ctx.refreshHome;

    var springboardEl = document.getElementById("osSpringboard");
    var pagesEl = document.getElementById("osPages");
    var dotsEl = document.getElementById("osDots");
    var dockEl = document.getElementById("osDock");
    var stageEl = document.getElementById("osStage");
    var sysSegWrap = document.getElementById("osSysSegWrap");
    var pagerEl = document.getElementById("pager");
    var chatDockEl = document.getElementById("chatDock");
    var modPaneEl = document.getElementById("osModPane");
    var modScrollEl = document.getElementById("osModScroll");
    var modDockForm = document.getElementById("osModDockForm");
    var modAskInput = document.getElementById("osModAskInput");
    var modVoiceBtn = document.getElementById("osModVoiceBtn");
    var navIcoEl = document.getElementById("osNavIco");
    var navTitleEl = document.getElementById("osNavTitle");
    var navActionsEl = document.getElementById("osNavActions");
    var backBtn = document.getElementById("osBackBtn");
    var homeIndBtn = document.getElementById("osHomeIndBtn");
    var editBtn = document.getElementById("osEditBtn");
    var pinnedWidgetEl = document.getElementById("osPinnedWidget");
    var spotForm = document.getElementById("osSpotForm");
    var spotInput = document.getElementById("osSpotInput");
    var spotVoiceBtn = document.getElementById("osSpotVoiceBtn");
    var modalEl = document.getElementById("osModal");
    var modalTitleEl = document.getElementById("osModalTitle");
    var modalBodyEl = document.getElementById("osModalBody");
    var modalCloseBtn = document.getElementById("osModalClose");

    if (!springboardEl || !pagesEl || !stageEl || !modalEl) return null;

    var osState = {
      activeApp: null, // null = SpringBoard; "asistan"|"posta"|"akis"|"notlar"|"mod:<id>"
      activePage: 0,
      jiggle: false,
      newModulePopId: "",
      modSearch: "",
      modStatusFilter: "all",
      viewOverride: {},
      lastModReply: "",
      lastModReplyFor: "",
      pendingMorphEl: null,
      snapObserver: null,
      didInitialDeepLink: false
    };

    // ==================== Native <dialog> & Safari closedby Fallback ====================
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      var pressedOutside = false;
      modalEl.addEventListener("pointerdown", function (e) {
        var r = modalEl.getBoundingClientRect();
        pressedOutside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      });
      modalEl.addEventListener("pointerup", function (e) {
        var r = modalEl.getBoundingClientRect();
        var relOut = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (pressedOutside && relOut && modalEl.open) modalEl.close("");
        pressedOutside = false;
      });
    }
    modalEl.addEventListener("close", function () {
      modalEl.returnValue = "";
    });
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener("click", function () {
        if (modalEl.open) modalEl.close("");
      });
    }

    function openModal(title, buildFn) {
      modalTitleEl.textContent = title || "Detay";
      modalBodyEl.replaceChildren();
      if (typeof buildFn === "function") buildFn(modalBodyEl);
      if (!modalEl.open) modalEl.showModal();
      var auto = modalBodyEl.querySelector("[autofocus], input, select");
      if (auto && typeof auto.focus === "function") {
        requestAnimationFrame(function () { auto.focus(); });
      }
    }

    function closeModal() {
      if (modalEl.open) modalEl.close("");
    }

    // ==================== App Metadata & Registry ====================
    function modulesList() {
      return Array.isArray(state.data?.modules) ? state.data.modules : [];
    }

    function mediaList() {
      return Array.isArray(state.data?.media) ? state.data.media : [];
    }

    function linkedAppsList() {
      return Array.isArray(state.data?.linkedApps) ? state.data.linkedApps : [];
    }

    function springboardCfg() {
      var sb = state.data?.springboard || {};
      var mods = modulesList();
      var lapps = linkedAppsList();
      var sysKeys = ["asistan", "posta", "akis", "notlar", "medya"];
      var appKeys = lapps.map(function (x) { return x.key || ("app:" + x.appId); });
      var valid = {};
      sysKeys.forEach(function (k) { valid[k] = true; });
      mods.forEach(function (m) { valid["mod:" + m.id] = true; });
      appKeys.forEach(function (k) { valid[k] = true; });

      var order = [];
      var seen = {};
      (Array.isArray(sb.order) ? sb.order : []).forEach(function (k) {
        if (valid[k] && !seen[k]) { seen[k] = true; order.push(k); }
      });
      sysKeys.concat(mods.map(function (m) { return "mod:" + m.id; })).concat(appKeys).forEach(function (k) {
        if (!seen[k]) { seen[k] = true; order.push(k); }
      });

      var dock = [];
      var seenDock = {};
      (Array.isArray(sb.dock) ? sb.dock : []).forEach(function (k) {
        if (valid[k] && !seenDock[k] && dock.length < 4) { seenDock[k] = true; dock.push(k); }
      });
      if (!dock.length) {
        var defs = mods.length ? ["asistan", "posta", "mod:" + mods[0].id, "akis"] : ["asistan", "posta", "notlar", "akis"];
        defs.forEach(function (k) {
          if (valid[k] && !seenDock[k] && dock.length < 4) { seenDock[k] = true; dock.push(k); }
        });
      }
      var pinnedId = sb.widgets?.pinnedModuleId || (mods[0]?.id || "");
      return { order: order, dock: dock, widgets: { showPulse: sb.widgets?.showPulse !== false, pinnedModuleId: pinnedId } };
    }

    function resolveAppMeta(appKey) {
      var d = state.data || {};
      if (appKey === "asistan") {
        return {
          key: "asistan", title: "Asistan", icon: "sparkles", color: "#2563eb",
          sysView: 0, badge: Number((d.approvals || []).length), isModule: false, slug: "asistan"
        };
      }
      if (appKey === "posta") {
        return {
          key: "posta", title: "Posta", icon: "mail", color: "#0ea5e9",
          sysView: 1, badge: Number(d.mail?.unreadCount || 0), isModule: false, slug: "posta"
        };
      }
      if (appKey === "akis") {
        return {
          key: "akis", title: "Akış", icon: "activity", color: "#10b981",
          sysView: 2, badge: 0, isModule: false, slug: "akis"
        };
      }
      if (appKey === "notlar") {
        var noteMod = modulesList().find(function (m) { return m.kind === "task" || String(m.slug || "").indexOf("not") >= 0; });
        return {
          key: "notlar", title: "Notlar", icon: "note", color: "#f59e0b",
          sysView: null, badge: noteMod ? Number(noteMod.openCount || 0) : 0, isModule: false,
          mod: noteMod || null, slug: "notlar"
        };
      }
      if (appKey === "medya") {
        return {
          key: "medya", title: "Medya", icon: "image", color: "#ec4899",
          sysView: null, badge: mediaList().length, isModule: false, slug: "medya"
        };
      }
      if (String(appKey || "").indexOf("app:") === 0) {
        var aid = appKey.slice(4);
        var lapp = linkedAppsList().find(function (x) { return x.appId === aid || x.key === appKey; });
        if (!lapp) return null;
        return {
          key: appKey,
          title: lapp.title || lapp.appTitle || "Proje",
          icon: lapp.icon || "grid",
          color: lapp.color || "#2563eb",
          sysView: null,
          badge: 0,
          isModule: false,
          isLinkedApp: true,
          linkedApp: lapp,
          slug: lapp.slug || lapp.appId
        };
      }
      if (String(appKey || "").indexOf("mod:") === 0) {
        var mid = appKey.slice(4);
        var mod = modulesList().find(function (m) { return m.id === mid; });
        if (!mod) return null;
        return {
          key: appKey,
          title: mod.title || "Uygulama",
          icon: mod.icon || "grid",
          color: mod.color || "#2563eb",
          sysView: null,
          badge: Number(mod.ruleBreachCount || mod.openCount || 0),
          isModule: true,
          mod: mod,
          slug: mod.slug || mod.id
        };
      }
      return null;
    }

    // ==================== Layout Persistence & Editing ====================
    function saveLayout(patch) {
      var cur = springboardCfg();
      var payload = {
        order: patch.order || cur.order,
        dock: patch.dock || cur.dock,
        widgets: patch.widgets ? Object.assign({}, cur.widgets, patch.widgets) : cur.widgets
      };
      state.data.springboard = payload;
      renderSpringboard();
      return apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/layout", payload)
        .then(function (res) {
          if (res.home) { state.data = res.home; renderAllSafe(); }
        }).catch(function (err) {
          showToast(err.message || "Düzen kaydedilemedi.");
        });
    }

    function moveAppInOrder(appKey, delta) {
      var cur = springboardCfg();
      var order = cur.order.slice();
      var idx = order.indexOf(appKey);
      if (idx < 0) return;
      var target = idx + delta;
      if (target < 0 || target >= order.length) return;
      var tmp = order[target];
      order[target] = order[idx];
      order[idx] = tmp;
      saveLayout({ order: order });
    }

    function toggleJiggle(force) {
      osState.jiggle = typeof force === "boolean" ? force : !osState.jiggle;
      springboardEl.setAttribute("data-jiggle", osState.jiggle ? "1" : "0");
      if (editBtn) {
        editBtn.textContent = osState.jiggle ? "Bitti" : "Düzenle";
        editBtn.setAttribute("aria-pressed", osState.jiggle ? "true" : "false");
      }
    }
    if (editBtn) {
      editBtn.addEventListener("click", function () { toggleJiggle(); });
    }

    // ==================== View Transitions + Stage Open/Close ====================
    function cleanupMorphMarkers() {
      document.querySelectorAll("[data-morph-src='1']").forEach(function (n) {
        n.style.viewTransitionName = "";
        n.removeAttribute("data-morph-src");
      });
    }

    function runViewTransition(domFn, sourceEl, focusEl) {
      cleanupMorphMarkers();
      var morphOn = Boolean(sourceEl && document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      if (morphOn) {
        sourceEl.style.viewTransitionName = "os-app-morph";
        sourceEl.setAttribute("data-morph-src", "1");
      }
      if (!document.startViewTransition) {
        domFn();
        if (focusEl && typeof focusEl.focus === "function") focusEl.focus();
        return;
      }
      var tr = document.startViewTransition(domFn);
      tr.finished.finally(function () {
        cleanupMorphMarkers();
        if (focusEl && typeof focusEl.focus === "function") focusEl.focus();
      });
    }

    function applySystemStageChrome(viewIdx) {
      var key = viewIdx === 1 ? "posta" : viewIdx === 2 ? "akis" : "asistan";
      var meta = resolveAppMeta(key);
      if (!meta) return;
      osState.activeApp = key;
      navIcoEl.style.background = squircleBg(meta.color);
      navIcoEl.replaceChildren(makeSvg(meta.icon, 14));
      navTitleEl.textContent = meta.title;
      sysSegWrap.hidden = false;
      pagerEl.hidden = false;
      if (chatDockEl) chatDockEl.hidden = viewIdx !== 0;
      modPaneEl.hidden = true;
      navActionsEl.replaceChildren();
      if (viewIdx === 0) {
        var newAppBtn = el("button", "os-nav-btn", "+ Uygulama");
        newAppBtn.type = "button";
        newAppBtn.addEventListener("click", openNewAppModal);
        navActionsEl.appendChild(newAppBtn);
      } else {
        var refBtn = el("button", "os-nav-btn", "Yenile");
        refBtn.type = "button";
        refBtn.addEventListener("click", function () { refreshHome(); });
        navActionsEl.appendChild(refBtn);
      }
    }

    function syncStageDom() {
      var activeKey = osState.activeApp;
      if (!activeKey) {
        stageEl.classList.remove("on");
        stageEl.inert = true;
        springboardEl.hidden = false;
        springboardEl.inert = false;
        return;
      }
      var meta = resolveAppMeta(activeKey);
      if (!meta) {
        osState.activeApp = null;
        syncStageDom();
        return;
      }
      toggleJiggle(false);
      springboardEl.hidden = true;
      springboardEl.inert = true;
      stageEl.classList.add("on");
      stageEl.inert = false;

      if (meta.sysView !== null) {
        applySystemStageChrome(meta.sysView);
        switchView(meta.sysView, true);
      } else {
        navIcoEl.style.background = squircleBg(meta.color);
        navIcoEl.replaceChildren(makeSvg(meta.icon, 14));
        navTitleEl.textContent = meta.title;
        navActionsEl.replaceChildren();
        sysSegWrap.hidden = true;
        pagerEl.hidden = true;
        if (chatDockEl) chatDockEl.hidden = true;
        modPaneEl.hidden = false;
        if (meta.key === "medya") renderMediaPane();
        else if (meta.isLinkedApp) renderLinkedAppPane(meta);
        else renderModulePane(meta);
      }
    }

    function openApp(appKey, sourceEl) {
      var meta = resolveAppMeta(appKey);
      if (!meta) return;
      if (osState.jiggle) { toggleJiggle(false); }
      osState.activeApp = appKey;
      osState.modSearch = "";
      osState.modStatusFilter = "all";
      runViewTransition(syncStageDom, sourceEl || null, navTitleEl);
    }

    function closeApp() {
      if (!osState.activeApp) return;
      osState.activeApp = null;
      runViewTransition(syncStageDom, null, pagesEl);
    }

    if (backBtn) backBtn.addEventListener("click", closeApp);
    if (homeIndBtn) {
      homeIndBtn.addEventListener("click", closeApp);
      var indY = 0;
      homeIndBtn.addEventListener("pointerdown", function (e) { indY = e.clientY; });
      homeIndBtn.addEventListener("pointerup", function (e) { if (indY - e.clientY > 24) closeApp(); });
    }

    // ==================== Medya Galerisi & Görsel Üretimi ====================
    function resolveMediaSrc(raw) {
      var s = String(raw || "").trim();
      if (!s) return "";
      if (/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(s)) return s;
      if (/^\/api\/(?:dot-factory\/mobile|media\/assets)\/[A-Za-z0-9_/?=&.%-]{6,220}$/.test(s)) {
        return (B.apiBase ? B.apiBase.replace(/\/$/, "") : "") + s;
      }
      return "";
    }

    function openGenerateImageModal() {
      openModal("Yeni Görsel Üret", function (bodyEl) {
        var form = el("form", "os-form");

        var fPrompt = el("div", "os-field");
        var lPrompt = el("label", "", "Görsel Tarifi");
        lPrompt.setAttribute("for", "osMediaPromptIn");
        var iPrompt = el("textarea");
        iPrompt.id = "osMediaPromptIn";
        iPrompt.rows = 3;
        iPrompt.required = true;
        iPrompt.placeholder = "Örn. Minimalist eczane vitrini ve sıcak gün ışığı afişi";
        iPrompt.setAttribute("aria-label", "Görsel tarifi");
        iPrompt.autofocus = true;
        fPrompt.appendChild(lPrompt);
        fPrompt.appendChild(iPrompt);
        form.appendChild(fPrompt);

        var fAspect = el("div", "os-field");
        var lAspect = el("label", "", "En / Boy Oranı");
        lAspect.setAttribute("for", "osMediaAspectIn");
        var sAspect = el("select");
        sAspect.id = "osMediaAspectIn";
        sAspect.setAttribute("aria-label", "En boy oranı");
        [["1:1", "Kare (1:1)"], ["16:9", "Yatay (16:9)"], ["9:16", "Dikey / Hikaye (9:16)"], ["4:3", "Standart (4:3)"]].forEach(function (pair) {
          var o = el("option", "", pair[1]);
          o.value = pair[0];
          sAspect.appendChild(o);
        });
        fAspect.appendChild(lAspect);
        fAspect.appendChild(sAspect);
        form.appendChild(fAspect);

        var fStyle = el("div", "os-field");
        var lStyle = el("label", "", "Görsel Stili");
        lStyle.setAttribute("for", "osMediaStyleIn");
        var sStyle = el("select");
        sStyle.id = "osMediaStyleIn";
        sStyle.setAttribute("aria-label", "Görsel stili");
        [["editorial", "Editoryal"], ["product", "Ürün Çekimi"], ["minimal", "Minimal"], ["3d", "3D Render"], ["appicon", "Uygulama İkonu"], ["sticker", "Çıkartma"]].forEach(function (pair) {
          var o = el("option", "", pair[1]);
          o.value = pair[0];
          sStyle.appendChild(o);
        });
        fStyle.appendChild(lStyle);
        fStyle.appendChild(sStyle);
        form.appendChild(fStyle);

        var acts = el("div", "os-dialog-actions");
        var submitB = el("button", "btn-pill pri", "Üret");
        submitB.type = "submit";
        var cancelB = el("button", "btn-pill", "İptal");
        cancelB.type = "button";
        cancelB.addEventListener("click", closeModal);
        acts.appendChild(submitB);
        acts.appendChild(cancelB);
        form.appendChild(acts);

        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var promptVal = iPrompt.value.trim();
          if (promptVal.length < 3) return showToast("Görsel tarifini en az 3 karakter yaz.");
          submitB.disabled = true;
          submitB.textContent = "Üretiliyor…";
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/media/generate", {
            prompt: promptVal,
            aspect: sAspect.value || "1:1",
            style: sStyle.value || "editorial"
          }).then(function (res) {
            if (res.home) state.data = res.home;
            closeModal();
            renderAllSafe();
            showToast("Görsel üretildi ve Medya galerisine eklendi");
          }).catch(function (err) {
            submitB.disabled = false;
            submitB.textContent = "Üret";
            showToast(err.message || "Görsel üretilemedi.");
          });
        });

        bodyEl.appendChild(form);
      });
    }

    function openMediaPreview(item) {
      if (!item) return;
      var fallbackAssetUrl = item.assetId
        ? ("/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/media/" + encodeURIComponent(item.assetId) + (B.scopedToken ? ("?t=" + encodeURIComponent(B.scopedToken)) : ""))
        : "";
      var src = resolveMediaSrc(item.url || fallbackAssetUrl);
      openModal(item.prompt ? String(item.prompt).slice(0, 60) : "Medya Önizleme", function (bodyEl) {
        if (src) {
          var img = document.createElement("img");
          img.className = "os-media-full-img";
          img.src = src;
          img.alt = item.prompt || "Üretilen görsel";
          bodyEl.appendChild(img);
        }
        bodyEl.appendChild(el("p", "prose", item.prompt || "Asistan tarafından üretilen görsel"));
        var metaBits = [item.model, item.created].filter(Boolean);
        if (metaBits.length) bodyEl.appendChild(el("small", "sheet-meta", metaBits.join(" · ")));

        var acts = el("div", "os-dialog-actions");
        var closeB = el("button", "btn-pill pri", "Kapat");
        closeB.type = "button";
        closeB.autofocus = true;
        closeB.addEventListener("click", closeModal);
        acts.appendChild(closeB);

        if (item.id) {
          var archB = el("button", "btn-pill", "Arşivle");
          archB.type = "button";
          archB.addEventListener("click", function () {
            archB.disabled = true;
            apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/media/" + encodeURIComponent(item.id), { archived: true })
              .then(function (res) {
                if (res.home) state.data = res.home;
                closeModal();
                renderAllSafe();
                showToast("Görsel arşivlendi");
              }).catch(function (err) {
                archB.disabled = false;
                showToast(err.message);
              });
          });
          acts.appendChild(archB);
        }
        bodyEl.appendChild(acts);
      });
    }

    function renderMediaPane() {
      navActionsEl.replaceChildren();
      var genBtn = el("button", "os-nav-btn pri", "+ Üret");
      genBtn.type = "button";
      genBtn.setAttribute("aria-label", "Yeni görsel üret");
      genBtn.addEventListener("click", openGenerateImageModal);
      navActionsEl.appendChild(genBtn);

      modScrollEl.replaceChildren();
      modDockForm.dataset.modId = "";

      var items = mediaList();
      var headRow = el("div", "card-head");
      headRow.appendChild(el("p", "os-mod-sub", "Asistanın ürettiği ve kaydettiği görseller"));
      headRow.appendChild(el("span", "tag blue", items.length + " görsel"));
      modScrollEl.appendChild(headRow);

      if (!items.length) {
        var emptyCard = el("article", "card");
        var eh = el("div", "card-head");
        eh.appendChild(el("h3", "", "Henüz üretilmiş görsel yok"));
        eh.appendChild(el("span", "tag blue", "Galeri"));
        emptyCard.appendChild(eh);
        emptyCard.appendChild(el("p", "prose", "Üstten + Üret düğmesine dokunabilir veya alttaki çubuktan asistana “Minimalist bir logo oluştur” diyerek yeni görsel üretebilirsin."));
        var foot = el("div", "card-foot");
        var firstBtn = el("button", "btn-pill pri", "+ İlk Görseli Üret");
        firstBtn.type = "button";
        firstBtn.addEventListener("click", openGenerateImageModal);
        foot.appendChild(firstBtn);
        emptyCard.appendChild(foot);
        modScrollEl.appendChild(emptyCard);
        return;
      }

      var grid = el("div", "os-media-grid");
      items.forEach(function (item) {
        var src = resolveMediaSrc(item.url);
        var tile = el("button", "os-media-tile");
        tile.type = "button";
        tile.setAttribute("aria-label", item.prompt || "Görseli aç");
        if (src) {
          var img = document.createElement("img");
          img.className = "os-media-img";
          img.src = src;
          img.alt = item.prompt || "Üretilen görsel";
          img.loading = "lazy";
          tile.appendChild(img);
        }
        tile.appendChild(el("span", "os-media-cap", item.prompt || "Görsel"));
        tile.addEventListener("click", function () { openMediaPreview(item); });
        grid.appendChild(tile);
      });
      modScrollEl.appendChild(grid);
    }

    // ==================== Linked Studio App & Interactive Mini-App Renderers ====================
    function renderLinkedAppPane(meta) {
      var lapp = meta.linkedApp;
      navActionsEl.replaceChildren();
      modScrollEl.replaceChildren();
      if (!lapp) return;
      modDockForm.dataset.modId = "";

      var refBtn = el("button", "os-nav-btn", "Yenile");
      refBtn.type = "button";
      refBtn.addEventListener("click", function () { renderLinkedAppPane(meta); });
      navActionsEl.appendChild(refBtn);

      var wrap = el("div", "os-linked-wrap");
      var head = el("div", "card-head");
      head.appendChild(el("p", "os-mod-sub", lapp.description || (lapp.appTitle + " Stüdyo uygulaması")));
      head.appendChild(el("span", "tag blue", lapp.status === "published" ? "Yayında" : "Taslak"));
      wrap.appendChild(head);

      var statusCard = el("p", "os-mod-sub", "Uygulama yükleniyor…");
      wrap.appendChild(statusCard);
      var frame = document.createElement("iframe");
      frame.className = "os-linked-frame";
      frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals");
      frame.title = lapp.title || lapp.appTitle || "Bağlı Stüdyo Uygulaması";
      frame.hidden = true;
      wrap.appendChild(frame);
      modScrollEl.appendChild(wrap);

      apiReq("GET", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/linked-apps/" + encodeURIComponent(lapp.appId) + "/render?format=json")
        .then(function (res) {
          statusCard.hidden = true;
          frame.hidden = false;
          frame.srcdoc = res.html || "<!doctype html><body><p>Önizleme bulunamadı.</p></body>";
        }).catch(function (err) {
          statusCard.textContent = err.message || "Bağlı uygulama yüklenemedi.";
        });
    }

    function openRulesModal(mod) {
      var localRules = Array.isArray(mod.rules) ? mod.rules.map(function (r) { return Object.assign({}, r); }) : [];
      openModal(mod.title + " · Sınır Kuralları", function (bodyEl) {
        var wrap = el("div", "os-form");
        var listBox = el("div", "os-rule-list");

        function syncRulesToServer(nextRules, msg) {
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), {
            rules: nextRules
          }).then(function (res) {
            if (res.home) state.data = res.home;
            var updatedMod = modulesList().find(function (x) { return x.id === mod.id; });
            if (updatedMod) mod = updatedMod;
            localRules = Array.isArray(mod.rules) ? mod.rules.slice() : [];
            drawRuleRows();
            renderAllSafe();
            showToast(msg || "Kurallar güncellendi");
          }).catch(function (err) { showToast(err.message); });
        }

        function drawRuleRows() {
          listBox.replaceChildren();
          if (!localRules.length) {
            listBox.appendChild(el("p", "os-mod-sub", "Henüz tanımlı sınır kuralı yok. Aşağıdan stok eşiği, gecikme veya bütçe sınırı ekleyebilirsin."));
            return;
          }
          localRules.forEach(function (r, idx) {
            var row = el("div", "os-rule-row");
            var txt = el("div");
            txt.appendChild(el("strong", "", r.label || (r.field + " " + r.op + " " + r.value)));
            txt.appendChild(el("small", "os-mod-sub", " (" + r.field + " · " + r.op + " " + (r.value ?? "") + ")"));
            row.appendChild(txt);
            var delB = el("button", "btn-pill os-danger-btn", "Sil");
            delB.type = "button";
            delB.setAttribute("aria-label", "Kuralı sil: " + (r.label || r.field));
            delB.addEventListener("click", function () {
              var next = localRules.filter(function (_, j) { return j !== idx; });
              syncRulesToServer(next, "Kural kaldırıldı");
            });
            row.appendChild(delB);
            listBox.appendChild(row);
          });
        }
        drawRuleRows();
        wrap.appendChild(listBox);

        var addForm = el("form", "os-form");
        var fLbl = el("div", "os-field");
        var lLbl = el("label", "", "Kural Adı");
        lLbl.setAttribute("for", "osRuleLabelIn");
        var iLbl = el("input");
        iLbl.id = "osRuleLabelIn";
        iLbl.placeholder = "Örn. Kritik stok 10 altı";
        fLbl.appendChild(lLbl);
        fLbl.appendChild(iLbl);
        addForm.appendChild(fLbl);

        var fField = el("div", "os-field");
        var lField = el("label", "", "Alan");
        lField.setAttribute("for", "osRuleFieldSel");
        var sField = el("select");
        sField.id = "osRuleFieldSel";
        [{ key: "status", label: "Durum (status)" }, { key: "amountKurus", label: "Tutar (amountKurus)" }, { key: "title", label: "Başlık (title)" }]
          .concat((mod.fields || []).map(function (f) { return { key: f.key, label: f.label || f.key }; }))
          .forEach(function (opt) {
            var o = document.createElement("option");
            o.value = opt.key;
            o.textContent = opt.label;
            sField.appendChild(o);
          });
        fField.appendChild(lField);
        fField.appendChild(sField);
        addForm.appendChild(fField);

        var fOp = el("div", "os-field");
        var lOp = el("label", "", "Koşul & Eşik Değeri");
        lOp.setAttribute("for", "osRuleOpSel");
        var sOp = el("select");
        sOp.id = "osRuleOpSel";
        [
          ["lte", "Küçük veya eşit (<=)"],
          ["lt", "Küçük (<)"],
          ["gte", "Büyük veya eşit (>=)"],
          ["gt", "Büyük (>)"],
          ["eq", "Eşit (=)"],
          ["empty", "Boş / Atamasız"],
          ["overdue", "Tarih Gecikmiş"]
        ].forEach(function (pair) {
          var o = document.createElement("option");
          o.value = pair[0];
          o.textContent = pair[1];
          sOp.appendChild(o);
        });
        var iVal = el("input");
        iVal.id = "osRuleValIn";
        iVal.placeholder = "Değer (örn. 10 veya 25000)";
        iVal.setAttribute("aria-label", "Eşik değeri");
        fOp.appendChild(lOp);
        fOp.appendChild(sOp);
        fOp.appendChild(iVal);
        addForm.appendChild(fOp);

        var fSev = el("div", "os-field");
        var lSev = el("label", "", "Uyarı Önem Düzeyi");
        lSev.setAttribute("for", "osRuleSevSel");
        var sSev = el("select");
        sSev.id = "osRuleSevSel";
        [["warn", "Uyarı (Sarı)"], ["danger", "Kritik (Kırmızı)"], ["info", "Bilgi"]].forEach(function (p) {
          var o = document.createElement("option");
          o.value = p[0];
          o.textContent = p[1];
          sSev.appendChild(o);
        });
        fSev.appendChild(lSev);
        fSev.appendChild(sSev);
        addForm.appendChild(fSev);

        var acts = el("div", "os-dialog-actions");
        var addB = el("button", "btn-pill pri", "+ Kural Ekle");
        addB.type = "submit";
        var clsB = el("button", "btn-pill", "Kapat");
        clsB.type = "button";
        clsB.addEventListener("click", closeModal);
        acts.appendChild(addB);
        acts.appendChild(clsB);
        addForm.appendChild(acts);

        addForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var rawV = iVal.value.trim();
          var numV = Number(rawV);
          var val = rawV !== "" && !isNaN(numV) && ["lte", "lt", "gte", "gt"].indexOf(sOp.value) >= 0 ? numV : rawV;
          var newRule = {
            id: "r_" + Date.now().toString(36),
            label: iLbl.value.trim() || (sField.value + " " + sOp.value + " " + rawV),
            field: sField.value,
            op: sOp.value,
            value: val,
            severity: sSev.value
          };
          iLbl.value = "";
          iVal.value = "";
          syncRulesToServer(localRules.concat([newRule]), "Sınır kuralı eklendi");
        });

        wrap.appendChild(addForm);
        bodyEl.appendChild(wrap);
      });
    }

    function renderModulePane(meta) {
      var mod = meta.mod;
      navActionsEl.replaceChildren();

      if (mod) {
        var addRecBtn = el("button", "os-nav-btn pri", "+ Ekle");
        addRecBtn.type = "button";
        addRecBtn.setAttribute("aria-label", "Yeni kayıt ekle");
        addRecBtn.addEventListener("click", function () { openRecordModal(mod, null); });
        navActionsEl.appendChild(addRecBtn);

        var ruleBtn = el("button", "os-nav-btn", "Kurallar" + (mod.ruleBreachCount ? " (" + mod.ruleBreachCount + ")" : ""));
        ruleBtn.type = "button";
        ruleBtn.setAttribute("aria-label", "Sınır kurallarını yönet");
        ruleBtn.addEventListener("click", function () { openRulesModal(mod); });
        navActionsEl.appendChild(ruleBtn);

        var setBtn = el("button", "os-nav-btn");
        setBtn.type = "button";
        setBtn.setAttribute("aria-label", "Uygulama ayarları");
        setBtn.appendChild(makeSvg("settings", 16));
        setBtn.addEventListener("click", function () { openAppSettingsModal(mod); });
        navActionsEl.appendChild(setBtn);
      } else if (meta.key === "notlar") {
        var addNoteBtn = el("button", "os-nav-btn pri", "+ Not");
        addNoteBtn.type = "button";
        addNoteBtn.addEventListener("click", function () { createQuickNoteFlow(); });
        navActionsEl.appendChild(addNoteBtn);
      }

      modScrollEl.replaceChildren();

      if (!mod) {
        var emptyNotes = el("article", "card");
        var nh = el("div", "card-head");
        nh.appendChild(el("h3", "", "Sesli & Hızlı Notlar"));
        nh.appendChild(el("span", "tag blue", "Hazır"));
        emptyNotes.appendChild(nh);
        emptyNotes.appendChild(el("p", "prose", "Henüz bir not defteri modülü kurulmadı. Tek dokunuşla ilk notunu ekle; asistan arka planda Notlar uygulamanı kurup tüm kayıtları burada saklasın."));
        var nFoot = el("div", "card-foot");
        var nBtn = el("button", "btn-pill pri", "+ İlk Notu Ekle");
        nBtn.type = "button";
        nBtn.addEventListener("click", createQuickNoteFlow);
        nFoot.appendChild(nBtn);
        emptyNotes.appendChild(nFoot);
        modScrollEl.appendChild(emptyNotes);
        modDockForm.dataset.modId = "";
        return;
      }

      modDockForm.dataset.modId = mod.id;

      // Subheader, View Switcher & Version
      var activeViewMode = osState.viewOverride[mod.id] || mod.viewMode || "cards";
      var infoRow = el("div", "card-head");
      infoRow.appendChild(el("p", "os-mod-sub", mod.description || (mod.title + " mini uygulaması")));

      var segView = el("div", "os-seg-view");
      segView.setAttribute("role", "tablist");
      segView.setAttribute("aria-label", "Görünüm modu");
      [["cards", "Kartlar"], ["table", "Tablo"], ["board", "Pano"]].forEach(function (pair) {
        var sb = el("button", "os-seg-btn", pair[1]);
        sb.type = "button";
        sb.setAttribute("role", "tab");
        sb.setAttribute("aria-selected", activeViewMode === pair[0] ? "true" : "false");
        sb.addEventListener("click", function () {
          osState.viewOverride[mod.id] = pair[0];
          segView.querySelectorAll(".os-seg-btn").forEach(function (x) {
            x.setAttribute("aria-selected", x === sb ? "true" : "false");
          });
          renderRecordsArea(mod, listEl, pair[0]);
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), {
            viewMode: pair[0]
          }).then(function (res) { if (res.home) state.data = res.home; }).catch(function () {});
        });
        segView.appendChild(sb);
      });
      infoRow.appendChild(segView);
      modScrollEl.appendChild(infoRow);

      // Breached Threshold Alerts
      if (Array.isArray(mod.alerts) && mod.alerts.length) {
        var alertStrip = el("div", "os-alert-strip");
        alertStrip.setAttribute("role", "status");
        mod.alerts.slice(0, 3).forEach(function (al) {
          var pill = el("div", "os-alert-pill" + (al.severity === "danger" ? " is-danger" : ""));
          pill.appendChild(el("span", "", (al.label || al.field) + " · " + (al.recordTitle || "")));
          pill.appendChild(el("small", "", String(al.actualValue ?? "")));
          alertStrip.appendChild(pill);
        });
        modScrollEl.appendChild(alertStrip);
      }

      // KPI Strip
      if (Array.isArray(mod.kpis) && mod.kpis.length) {
        var krow = el("div", "kpi-row");
        mod.kpis.slice(0, 3).forEach(function (k, idx) {
          var kEl = el("div", "kpi" + (idx === 0 ? " is-accent" : ""));
          kEl.appendChild(el("small", "", k.label || "Ölçüm"));
          kEl.appendChild(el("strong", "", k.value ?? "0"));
          krow.appendChild(kEl);
        });
        modScrollEl.appendChild(krow);
      }

      // Assistant context reply banner if user just asked inside this module
      if (osState.lastModReply && osState.lastModReplyFor === mod.id) {
        var banner = el("div", "os-mod-reply-banner");
        banner.appendChild(el("span", "", osState.lastModReply));
        var dismissB = el("button", "os-tile-act", "✕");
        dismissB.type = "button";
        dismissB.setAttribute("aria-label", "Yanıtı gizle");
        dismissB.addEventListener("click", function () {
          osState.lastModReply = "";
          renderModulePane(resolveAppMeta(osState.activeApp));
        });
        banner.appendChild(dismissB);
        modScrollEl.appendChild(banner);
      }

      // Search & Status Filter Toolbar
      var toolbar = el("div", "os-mod-toolbar");
      var searchIn = el("input", "os-search-in");
      searchIn.type = "search";
      searchIn.value = osState.modSearch;
      searchIn.placeholder = mod.title + " içinde ara…";
      searchIn.setAttribute("aria-label", mod.title + " kayıtlarında ara");
      searchIn.addEventListener("input", function () {
        osState.modSearch = searchIn.value;
        renderRecordsArea(mod, listEl, osState.viewOverride[mod.id] || mod.viewMode || "cards");
      });
      toolbar.appendChild(searchIn);

      var filterValues = ["all", "acik", "tamamlandi"];
      (mod.fields || []).forEach(function (f) {
        if (f.type === "status" && Array.isArray(f.options)) {
          f.options.forEach(function (opt) {
            var low = String(opt).toLocaleLowerCase("tr");
            if (filterValues.indexOf(low) < 0 && filterValues.indexOf(opt) < 0) filterValues.push(opt);
          });
        }
      });
      var fltRow = el("div", "filters");
      fltRow.setAttribute("role", "group");
      fltRow.setAttribute("aria-label", "Durum süzgeci");
      filterValues.slice(0, 6).forEach(function (fv) {
        var lbl = fv === "all" ? "Tümü" : formatStatusLabel(fv);
        var fb = el("button", "flt" + (osState.modStatusFilter === fv ? " on" : ""), lbl);
        fb.type = "button";
        fb.addEventListener("click", function () {
          osState.modStatusFilter = fv;
          fltRow.querySelectorAll(".flt").forEach(function (x) { x.classList.toggle("on", x === fb); });
          renderRecordsArea(mod, listEl, osState.viewOverride[mod.id] || mod.viewMode || "cards");
        });
        fltRow.appendChild(fb);
      });
      toolbar.appendChild(fltRow);
      modScrollEl.appendChild(toolbar);

      var listEl = el("div", "os-rec-list");
      modScrollEl.appendChild(listEl);
      renderRecordsArea(mod, listEl, activeViewMode);
    }

    function filterModuleRecords(mod) {
      var qStr = String(osState.modSearch || "").trim().toLocaleLowerCase("tr");
      var fVal = osState.modStatusFilter;
      return (mod.records || []).filter(function (r) {
        if (fVal !== "all") {
          var stLow = String(r.status || "").toLocaleLowerCase("tr");
          var dataVals = Object.values(r.data || {}).map(function (v) { return String(v).toLocaleLowerCase("tr"); });
          var fLow = String(fVal).toLocaleLowerCase("tr");
          if (stLow !== fLow && dataVals.indexOf(fLow) < 0) return false;
        }
        if (qStr) {
          var hay = (String(r.title || "") + " " + JSON.stringify(r.data || {})).toLocaleLowerCase("tr");
          if (hay.indexOf(qStr) < 0) return false;
        }
        return true;
      });
    }

    function renderRecordsArea(mod, listEl, viewMode) {
      var mode = viewMode || osState.viewOverride[mod.id] || mod.viewMode || "cards";
      if (mode === "table") return renderRecordsTable(mod, listEl);
      if (mode === "board") return renderRecordsBoard(mod, listEl);
      return renderRecordsList(mod, listEl);
    }

    function renderEmptyRecords(mod, listEl) {
      var emp = el("article", "card");
      emp.appendChild(el("h3", "", (mod.records || []).length ? "Eşleşen kayıt yok" : "Henüz kayıt yok"));
      emp.appendChild(el("p", "prose", "Üstten + Ekle düğmesiyle form açabilir veya alttaki çubuktan asistana söyleyerek kayıt ekleyebilirsin."));
      var eFoot = el("div", "card-foot");
      var addB = el("button", "btn-pill pri", "+ İlk Kaydı Ekle");
      addB.type = "button";
      addB.addEventListener("click", function () { openRecordModal(mod, null); });
      eFoot.appendChild(addB);
      var askEx = el("button", "btn-pill", "Asistanla Sütun Ekle");
      askEx.type = "button";
      askEx.addEventListener("click", function () {
        modAskInput.value = "Modülü geliştir: öncelik alanı ekle";
        modAskInput.focus();
      });
      eFoot.appendChild(askEx);
      emp.appendChild(eFoot);
      listEl.appendChild(emp);
    }

    function patchRecordStatus(rec, nextStatus) {
      apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/records/" + encodeURIComponent(rec.id), { status: nextStatus })
        .then(function (res) {
          if (res.home) { state.data = res.home; renderAllSafe(); }
          showToast("Durum güncellendi: " + formatStatusLabel(nextStatus));
        }).catch(function (err) { showToast(err.message); });
    }

    function renderRecordsTable(mod, listEl) {
      listEl.replaceChildren();
      var recs = filterModuleRecords(mod);
      if (!recs.length) return renderEmptyRecords(mod, listEl);

      var region = el("div", "os-table-wrap");
      region.setAttribute("tabindex", "0");
      region.setAttribute("role", "region");
      region.setAttribute("aria-label", mod.title + " tablosu");

      var table = el("table", "os-table");
      var thead = document.createElement("thead");
      var hr = document.createElement("tr");
      var dynFields = (mod.fields || []).slice(0, 4);

      function addTh(txt) {
        var th = el("th", "", txt);
        th.scope = "col";
        hr.appendChild(th);
      }
      addTh("Kayıt");
      addTh("Durum");
      dynFields.forEach(function (f) { addTh(f.label || f.key); });
      addTh("Tutar");
      addTh("İşlem");
      thead.appendChild(hr);
      table.appendChild(thead);

      var tbody = document.createElement("tbody");
      var hitsById = mod.ruleHits || {};
      recs.forEach(function (rec) {
        var hits = hitsById[rec.id] || [];
        var tr = el("tr", hits.length ? "is-breach" : "");

        var tdTitle = document.createElement("td");
        tdTitle.setAttribute("data-label", "Kayıt");
        tdTitle.appendChild(el("strong", "", rec.title));
        if (hits.length) tdTitle.appendChild(el("span", "os-breach-tag", hits[0].label || "Eşik"));
        tr.appendChild(tdTitle);

        var tdSt = document.createElement("td");
        tdSt.setAttribute("data-label", "Durum");
        var done = isDoneStatus(rec.status);
        var stB = el("button", "os-rec-status" + (done ? " is-done" : ""), formatStatusLabel(rec.status));
        stB.type = "button";
        stB.setAttribute("aria-label", "Durumu değiştir: " + rec.title);
        stB.addEventListener("click", function () { patchRecordStatus(rec, done ? "acik" : "tamamlandi"); });
        tdSt.appendChild(stB);
        tr.appendChild(tdSt);

        dynFields.forEach(function (f) {
          var v = rec.data?.[f.key];
          var isNum = f.type === "number" || f.type === "currency";
          var td = el("td", isNum ? "is-num" : "", v !== undefined && v !== null && String(v) !== "" ? String(v) : "—");
          td.setAttribute("data-label", f.label || f.key);
          tr.appendChild(td);
        });

        var tdAmt = el("td", "is-num", formatKurus(rec.amountKurus) || "—");
        tdAmt.setAttribute("data-label", "Tutar");
        tr.appendChild(tdAmt);

        var tdAct = document.createElement("td");
        tdAct.setAttribute("data-label", "İşlem");
        var edB = el("button", "os-rec-open-btn", "Düzenle");
        edB.type = "button";
        edB.addEventListener("click", function () { openRecordModal(mod, rec); });
        tdAct.appendChild(edB);
        tr.appendChild(tdAct);

        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      region.appendChild(table);
      listEl.appendChild(region);
    }

    function renderRecordsBoard(mod, listEl) {
      listEl.replaceChildren();
      var recs = filterModuleRecords(mod);
      if (!recs.length) return renderEmptyRecords(mod, listEl);

      var lanes = [
        { id: "open", label: "Açık & Bekleyen", next: "devam", match: function (s) { return !isDoneStatus(s) && s !== "devam" && s !== "inceleme"; } },
        { id: "prog", label: "İşlemde", next: "tamamlandi", match: function (s) { return s === "devam" || s === "inceleme"; } },
        { id: "done", label: "Tamamlandı", next: "acik", match: function (s) { return isDoneStatus(s); } }
      ];
      var board = el("div", "os-board");
      var hitsById = mod.ruleHits || {};
      lanes.forEach(function (lane) {
        var col = el("section", "os-board-col");
        var items = recs.filter(function (r) { return lane.match(String(r.status || "acik").toLocaleLowerCase("tr")); });
        var head = el("div", "os-board-head");
        head.appendChild(el("span", "", lane.label));
        head.appendChild(el("span", "tag blue", String(items.length)));
        col.appendChild(head);
        items.forEach(function (rec) {
          var hits = hitsById[rec.id] || [];
          var card = el("article", "os-board-card" + (hits.length ? " is-breach" : ""));
          card.appendChild(el("h4", "", rec.title));
          var amt = formatKurus(rec.amountKurus);
          if (amt) card.appendChild(el("small", "os-rec-amount", amt));
          if (hits.length) card.appendChild(el("span", "os-breach-tag", hits[0].label || "Uyarı"));
          var acts = el("div", "os-board-acts");
          var moveB = el("button", "os-rec-status", lane.id === "done" ? "↺ Aç" : "→ İlerlet");
          moveB.type = "button";
          moveB.setAttribute("aria-label", rec.title + " durumunu ilerlet");
          moveB.addEventListener("click", function () { patchRecordStatus(rec, lane.next); });
          var edB = el("button", "os-rec-open-btn", "Düzenle");
          edB.type = "button";
          edB.addEventListener("click", function () { openRecordModal(mod, rec); });
          acts.appendChild(moveB);
          acts.appendChild(edB);
          card.appendChild(acts);
          col.appendChild(card);
        });
        board.appendChild(col);
      });
      listEl.appendChild(board);
    }

    function renderRecordsList(mod, listEl) {
      listEl.replaceChildren();
      var recs = filterModuleRecords(mod);
      if (!recs.length) return renderEmptyRecords(mod, listEl);

      var hitsById = mod.ruleHits || {};
      recs.forEach(function (rec) {
        var hits = hitsById[rec.id] || [];
        var card = el("article", "os-rec-card");
        var top = el("div", "os-rec-top");
        top.appendChild(el("h3", "os-rec-title", rec.title));
        var amtStr = formatKurus(rec.amountKurus);
        if (amtStr) top.appendChild(el("span", "os-rec-amount", amtStr));
        card.appendChild(top);

        var metaRow = el("div", "os-rec-meta");
        var done = isDoneStatus(rec.status);
        var hot = String(rec.status || "").toLowerCase() === "acil";
        var stBtn = el("button", "os-rec-status" + (done ? " is-done" : hot ? " is-hot" : ""), formatStatusLabel(rec.status));
        stBtn.type = "button";
        stBtn.setAttribute("aria-label", "Durumu değiştir: " + rec.title);
        stBtn.addEventListener("click", function () {
          patchRecordStatus(rec, done ? "acik" : "tamamlandi");
        });
        metaRow.appendChild(stBtn);

        if (hits.length) metaRow.appendChild(el("span", "os-breach-tag", hits[0].label || "Kural Uyarısı"));

        (mod.fields || []).forEach(function (f) {
          var v = rec.data?.[f.key];
          if (v !== undefined && v !== null && String(v).trim() !== "") {
            metaRow.appendChild(el("span", "os-rec-chip", (f.label || f.key) + ": " + String(v)));
          }
        });
        card.appendChild(metaRow);

        var foot = el("div", "os-rec-foot");
        foot.appendChild(el("small", "sheet-meta", rec.created || ""));
        var openB = el("button", "os-rec-open-btn", "Düzenle");
        openB.type = "button";
        openB.addEventListener("click", function () { openRecordModal(mod, rec); });
        foot.appendChild(openB);
        card.appendChild(foot);

        listEl.appendChild(card);
      });
    }

    function createQuickNoteFlow() {
      openModal("Yeni Not Ekle", function (bodyEl) {
        var form = el("form", "os-form");
        var f1 = el("div", "os-field");
        var l1 = el("label", "", "Not Başlığı / İçerik");
        l1.setAttribute("for", "osQuickNoteIn");
        var i1 = el("input");
        i1.id = "osQuickNoteIn";
        i1.required = true;
        i1.placeholder = "Örn. Yarın 14:00 müşteri toplantısı";
        i1.autofocus = true;
        f1.appendChild(l1);
        f1.appendChild(i1);
        form.appendChild(f1);

        var acts = el("div", "os-dialog-actions");
        var saveB = el("button", "btn-pill pri", "Kaydet");
        saveB.type = "submit";
        var cancelB = el("button", "btn-pill", "İptal");
        cancelB.type = "button";
        cancelB.addEventListener("click", closeModal);
        acts.appendChild(saveB);
        acts.appendChild(cancelB);
        form.appendChild(acts);

        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var val = i1.value.trim();
          if (val.length < 2) return showToast("En az 2 karakter yaz.");
          saveB.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules", {
            title: "Notlar & Görevler",
            kind: "task",
            icon: "note",
            color: "#f59e0b"
          }).then(function (mres) {
            var newModId = mres.module?.id;
            if (!newModId) throw new Error("Not modülü kurulamadı.");
            return apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(newModId) + "/records", {
              title: val, status: "acik", data: { oncelik: "Normal" }
            });
          }).then(function (rres) {
            if (rres.home) { state.data = rres.home; }
            closeModal();
            renderAllSafe();
            showToast("Not kaydedildi");
          }).catch(function (err) {
            saveB.disabled = false;
            showToast(err.message);
          });
        });
        bodyEl.appendChild(form);
      });
    }

    // ==================== Native Dialog Flows ====================
    function openNewAppModal() {
      openModal("Yeni Mini Uygulama & Araç Kataloğu", function (bodyEl) {
        var mode = "catalog";
        var seg = el("div", "os-seg-view");
        seg.setAttribute("role", "tablist");
        seg.setAttribute("aria-label", "Kurulum sekmesi");

        var catPane = el("div", "os-form");
        var customPane = el("form", "os-form");
        customPane.hidden = true;

        var tCat = el("button", "os-seg-btn", "Hazır Araç Kataloğu");
        tCat.type = "button";
        tCat.setAttribute("role", "tab");
        tCat.setAttribute("aria-selected", "true");
        var tCus = el("button", "os-seg-btn", "Özel Modül");
        tCus.type = "button";
        tCus.setAttribute("role", "tab");
        tCus.setAttribute("aria-selected", "false");

        function switchTab(next) {
          mode = next;
          catPane.hidden = mode !== "catalog";
          customPane.hidden = mode !== "custom";
          tCat.setAttribute("aria-selected", mode === "catalog" ? "true" : "false");
          tCus.setAttribute("aria-selected", mode === "custom" ? "true" : "false");
        }
        tCat.addEventListener("click", function () { switchTab("catalog"); });
        tCus.addEventListener("click", function () { switchTab("custom"); });
        seg.appendChild(tCat);
        seg.appendChild(tCus);
        bodyEl.appendChild(seg);

        // Tab 1: Hazır Araç Kataloğu (148+ araç)
        var catTools = [];
        var catFilterWrap = el("div", "os-field");
        var catSel = document.createElement("select");
        catSel.setAttribute("aria-label", "Araç kategorisi");
        var optAll = document.createElement("option");
        optAll.value = "";
        optAll.textContent = "Tüm Kategoriler";
        catSel.appendChild(optAll);
        catFilterWrap.appendChild(catSel);

        var catSearch = el("input", "os-search-in");
        catSearch.type = "search";
        catSearch.placeholder = "Örn. stok eşiği, su takibi, CRM, oyun…";
        catSearch.setAttribute("aria-label", "Hazır araçlarda ara");
        catFilterWrap.appendChild(catSearch);
        catPane.appendChild(catFilterWrap);

        var catList = el("div", "os-catalog-list");
        catList.appendChild(el("p", "os-mod-sub", "Araç kataloğu yükleniyor…"));
        catPane.appendChild(catList);

        function renderCatalogRows() {
          catList.replaceChildren();
          var cVal = catSel.value;
          var qVal = catSearch.value.trim().toLocaleLowerCase("tr");
          var shown = catTools.filter(function (tl) {
            if (cVal && tl.category !== cVal) return false;
            if (qVal) {
              var hay = (tl.title + " " + tl.summary + " " + (tl.categoryLabel || "") + " " + (tl.tags || []).join(" ")).toLocaleLowerCase("tr");
              if (hay.indexOf(qVal) < 0) return false;
            }
            return true;
          }).slice(0, 40);
          if (!shown.length) {
            catList.appendChild(el("p", "os-mod-sub", "Eşleşen hazır araç bulunamadı."));
            return;
          }
          shown.forEach(function (tl) {
            var item = el("div", "os-catalog-item");
            var info = el("div");
            info.appendChild(el("strong", "", tl.title));
            info.appendChild(el("small", "", (tl.categoryLabel || "") + " · " + tl.summary));
            item.appendChild(info);
            var addB = el("button", "btn-pill pri", "Kur");
            addB.type = "button";
            addB.addEventListener("click", function () {
              addB.disabled = true;
              addB.textContent = "…";
              apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/install-tool", { toolId: tl.id })
                .then(function (res) {
                  if (res.home) state.data = res.home;
                  closeModal();
                  if (res.module?.id) highlightNewModuleIcon(res.module.id, res.module.title);
                  else renderAllSafe();
                  if (osState.activeApp) closeApp();
                }).catch(function (err) {
                  addB.disabled = false;
                  addB.textContent = "Kur";
                  showToast(err.message);
                });
            });
            item.appendChild(addB);
            catList.appendChild(item);
          });
        }

        catSel.addEventListener("change", renderCatalogRows);
        catSearch.addEventListener("input", renderCatalogRows);
        apiReq("GET", "/api/tools-catalog?limit=160").then(function (res) {
          catTools = Array.isArray(res.items) ? res.items : [];
          (res.categories || []).forEach(function (c) {
            var o = document.createElement("option");
            o.value = c.id;
            o.textContent = c.label;
            catSel.appendChild(o);
          });
          renderCatalogRows();
        }).catch(function (err) {
          catList.replaceChildren(el("p", "os-mod-sub", err.message || "Katalog yüklenemedi."));
        });

        var catFooter = el("div", "os-dialog-actions");
        var clsCatB = el("button", "btn-pill", "Kapat");
        clsCatB.type = "button";
        clsCatB.addEventListener("click", closeModal);
        catFooter.appendChild(clsCatB);
        catPane.appendChild(catFooter);
        bodyEl.appendChild(catPane);

        // Tab 2: Özel Modül Formu (Hazır Mobil Tarifler dahil)
        var recipes = [
          { label: "CRM & Saha Satış", val: "CRM Müşteri ve Saha Satış Takip", desc: "Fırsat, teklif & takip", grad: "linear-gradient(135deg,#2563EB,#06B6D4)" },
          { label: "Randevu & Klinik", val: "Randevu ve Hasta Takvim Yönetimi", desc: "Slot, hatırlatma & not", grad: "linear-gradient(135deg,#059669,#14B8A6)" },
          { label: "Stok & Kritik Alarm", val: "Stok Sayım ve Kritik Uyarı Paneli", desc: "Eşik alarmı & tedarik", grad: "linear-gradient(135deg,#D97706,#F59E0B)" },
          { label: "Kasa & Nakit Akış", val: "Kasa Tahsilat ve Nakit Akışı", desc: "Gelir, gider & vade", grad: "linear-gradient(135deg,#7C3AED,#EC4899)" },
          { label: "Görev & Kanban", val: "Ekip Görev ve Haftalık Planlayıcı", desc: "Aşama, öncelik & teslim", grad: "linear-gradient(135deg,#0EA5E9,#6366F1)" },
          { label: "İçerik & Medya", val: "İçerik Takvimi ve Görsel Stüdyo", desc: "Post, kampanya & görsel", grad: "linear-gradient(135deg,#E11D48,#FB7185)" }
        ];
        var rHead = el("div", "os-recipe-kicker", "Hazır Mobil Tarifler — dokun ve özelleştir");
        customPane.appendChild(rHead);
        var pRow = el("div", "os-recipe-grid");
        var titleIn = el("input");
        titleIn.id = "osNewAppTitle";
        titleIn.required = true;
        titleIn.placeholder = "Örn. Emlak Portföy CRM";

        recipes.forEach(function (rc) {
          var pb = el("button", "os-recipe-card");
          pb.type = "button";
          pb.setAttribute("aria-pressed", "false");
          var dot = el("span", "os-recipe-dot");
          dot.style.background = rc.grad;
          dot.textContent = rc.label.slice(0, 1);
          var txt = el("span", "os-recipe-copy");
          txt.appendChild(el("strong", "", rc.label));
          txt.appendChild(el("small", "", rc.desc));
          pb.appendChild(dot);
          pb.appendChild(txt);
          pb.addEventListener("click", function () {
            titleIn.value = rc.val;
            pRow.querySelectorAll(".os-recipe-card").forEach(function (x) {
              var active = x === pb;
              x.classList.toggle("on", active);
              x.setAttribute("aria-pressed", active ? "true" : "false");
            });
          });
          pRow.appendChild(pb);
        });
        customPane.appendChild(pRow);

        var f1 = el("div", "os-field");
        var l1 = el("label", "", "Uygulama Adı veya Amacı");
        l1.setAttribute("for", "osNewAppTitle");
        f1.appendChild(l1);
        f1.appendChild(titleIn);
        customPane.appendChild(f1);

        var fVm = el("div", "os-field");
        var lVm = el("label", "", "Görünüm Biçimi");
        lVm.setAttribute("for", "osNewAppViewMode");
        var sVm = document.createElement("select");
        sVm.id = "osNewAppViewMode";
        [["cards", "Apple Kartlar"], ["table", "Tablo"], ["board", "Kanban Pano"]].forEach(function (p) {
          var o = document.createElement("option");
          o.value = p[0];
          o.textContent = p[1];
          sVm.appendChild(o);
        });
        fVm.appendChild(lVm);
        fVm.appendChild(sVm);
        customPane.appendChild(fVm);

        var acts = el("div", "os-dialog-actions");
        var aiBtn = el("button", "btn-pill pri", "Asistanla Kur ✨");
        aiBtn.type = "submit";
        var quickBtn = el("button", "btn-pill", "Hızlı Kur");
        quickBtn.type = "button";
        var cancelBtn = el("button", "btn-pill", "Kapat");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", closeModal);

        acts.appendChild(aiBtn);
        acts.appendChild(quickBtn);
        acts.appendChild(cancelBtn);
        customPane.appendChild(acts);

        function createQuick() {
          var v = titleIn.value.trim();
          if (v.length < 2) return showToast("Uygulama adını en az 2 karakter yaz.");
          aiBtn.disabled = quickBtn.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules", { title: v, viewMode: sVm.value })
            .then(function (res) {
              if (res.home) state.data = res.home;
              closeModal();
              if (res.module?.id) highlightNewModuleIcon(res.module.id, res.module.title);
              else renderAllSafe();
              if (osState.activeApp) closeApp();
            }).catch(function (err) {
              aiBtn.disabled = quickBtn.disabled = false;
              showToast(err.message);
            });
        }

        quickBtn.addEventListener("click", createQuick);
        customPane.addEventListener("submit", function (e) {
          e.preventDefault();
          var v = titleIn.value.trim();
          if (v.length < 2) return showToast("Uygulama adını en az 2 karakter yaz.");
          closeModal();
          if (osState.activeApp) closeApp();
          sendPrompt("Bana " + v + " uygulaması kur", "text");
        });

        bodyEl.appendChild(customPane);
      });
    }

    function openRecordModal(mod, rec) {
      var isEdit = Boolean(rec);
      openModal(isEdit ? "Kaydı Düzenle" : ("Yeni " + mod.title + " Kaydı"), function (bodyEl) {
        var form = el("form", "os-form");
        var fTitle = el("div", "os-field");
        var lTitle = el("label", "", "Başlık / Ad");
        lTitle.setAttribute("for", "osRecTitleIn");
        var iTitle = el("input");
        iTitle.id = "osRecTitleIn";
        iTitle.required = true;
        iTitle.value = rec?.title || "";
        iTitle.placeholder = "Örn. Anadolu Dental teklif";
        iTitle.autofocus = true;
        fTitle.appendChild(lTitle);
        fTitle.appendChild(iTitle);
        form.appendChild(fTitle);

        var fStatus = el("div", "os-field");
        var lStatus = el("label", "", "Durum");
        lStatus.setAttribute("for", "osRecStatusIn");
        var sStatus = el("select");
        sStatus.id = "osRecStatusIn";
        [["acik", "Açık"], ["acil", "Acil"], ["tamamlandi", "Tamamlandı"], ["kazanildi", "Kazanıldı"]].forEach(function (pair) {
          var opt = el("option", "", pair[1]);
          opt.value = pair[0];
          if ((rec?.status || "acik") === pair[0]) opt.selected = true;
          sStatus.appendChild(opt);
        });
        fStatus.appendChild(lStatus);
        fStatus.appendChild(sStatus);
        form.appendChild(fStatus);

        var fieldInputs = {};
        var hasCurrencyField = false;
        (mod.fields || []).forEach(function (f, idx) {
          if (f.type === "currency") hasCurrencyField = true;
          var wrap = el("div", "os-field");
          var fid = "osRecField_" + idx;
          var lbl = el("label", "", f.label || f.key);
          lbl.setAttribute("for", fid);
          var curVal = rec?.data?.[f.key];
          if (f.type === "currency" && !curVal && rec?.amountKurus) {
            curVal = String(rec.amountKurus / 100);
          }
          var ctrl;
          if (f.type === "status" && Array.isArray(f.options) && f.options.length) {
            ctrl = el("select");
            var emptyOpt = el("option", "", "Seçin…");
            emptyOpt.value = "";
            ctrl.appendChild(emptyOpt);
            f.options.forEach(function (op) {
              var o = el("option", "", op);
              o.value = op;
              if (String(curVal || "") === op) o.selected = true;
              ctrl.appendChild(o);
            });
          } else {
            ctrl = el("input");
            ctrl.type = f.type === "number" || f.type === "currency" ? "number" : f.type === "date" ? "date" : "text";
            if (f.type === "currency") ctrl.step = "any";
            ctrl.value = curVal != null ? String(curVal) : "";
          }
          ctrl.id = fid;
          fieldInputs[f.key] = { def: f, ctrl: ctrl };
          wrap.appendChild(lbl);
          wrap.appendChild(ctrl);
          form.appendChild(wrap);
        });

        var amtIn = null;
        if (!hasCurrencyField && (mod.kind === "crm" || mod.kind === "erp" || (rec && rec.amountKurus > 0))) {
          var fAmt = el("div", "os-field");
          var lAmt = el("label", "", "Tutar (₺)");
          lAmt.setAttribute("for", "osRecAmtIn");
          amtIn = el("input");
          amtIn.id = "osRecAmtIn";
          amtIn.type = "number";
          amtIn.step = "any";
          amtIn.value = rec?.amountKurus ? String(rec.amountKurus / 100) : "";
          fAmt.appendChild(lAmt);
          fAmt.appendChild(amtIn);
          form.appendChild(fAmt);
        }

        var acts = el("div", "os-dialog-actions");
        var saveB = el("button", "btn-pill pri", isEdit ? "Güncelle" : "Kaydet");
        saveB.type = "submit";
        acts.appendChild(saveB);

        if (isEdit) {
          var askB = el("button", "btn-pill", "Asistana Sor");
          askB.type = "button";
          askB.addEventListener("click", function () {
            closeModal();
            modAskInput.value = rec.title + " kaydı için sonraki adımı öner";
            modAskInput.focus();
          });
          acts.appendChild(askB);

          var archiveConfirm = false;
          var archB = el("button", "btn-pill os-danger-btn", "Arşivle");
          archB.type = "button";
          archB.addEventListener("click", function () {
            if (!archiveConfirm) {
              archiveConfirm = true;
              archB.textContent = "Onayla ve Arşivle";
              return;
            }
            archB.disabled = true;
            apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/records/" + encodeURIComponent(rec.id), { archived: true })
              .then(function (res) {
                if (res.home) state.data = res.home;
                closeModal();
                renderAllSafe();
                showToast("Kayıt arşivlendi");
              }).catch(function (err) { archB.disabled = false; showToast(err.message); });
          });
          acts.appendChild(archB);
        }

        var cancelB = el("button", "btn-pill", "Kapat");
        cancelB.type = "button";
        cancelB.addEventListener("click", closeModal);
        acts.appendChild(cancelB);
        form.appendChild(acts);

        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var tVal = iTitle.value.trim();
          if (tVal.length < 2) return showToast("Başlık en az 2 karakter olmalı.");
          var dataObj = {};
          var amountTl = amtIn ? amtIn.value : undefined;
          Object.keys(fieldInputs).forEach(function (k) {
            var item = fieldInputs[k];
            var val = item.ctrl.value.trim();
            if (val !== "") dataObj[k] = val;
            if (item.def.type === "currency" && amountTl === undefined && val !== "") {
              amountTl = val;
            }
          });
          saveB.disabled = true;
          var path = isEdit
            ? "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/records/" + encodeURIComponent(rec.id)
            : "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/records";
          var method = isEdit ? "PATCH" : "POST";
          apiReq(method, path, { title: tVal, status: sStatus.value, amountTl: amountTl, data: dataObj })
            .then(function (res) {
              if (res.home) state.data = res.home;
              closeModal();
              renderAllSafe();
              showToast(isEdit ? "Kayıt güncellendi" : "Kayıt eklendi");
            }).catch(function (err) {
              saveB.disabled = false;
              showToast(err.message);
            });
        });

        bodyEl.appendChild(form);
      });
    }

    function openAppSettingsModal(mod) {
      openModal("Uygulama Ayarları", function (bodyEl) {
        var form = el("form", "os-form");
        var selectedIcon = mod.icon || "grid";
        var selectedColor = mod.color || "#2563eb";

        var f1 = el("div", "os-field");
        var l1 = el("label", "", "Uygulama Adı");
        l1.setAttribute("for", "osModRenameIn");
        var i1 = el("input");
        i1.id = "osModRenameIn";
        i1.required = true;
        i1.value = mod.title || "";
        f1.appendChild(l1);
        f1.appendChild(i1);
        form.appendChild(f1);

        var iconWrap = el("div", "os-field");
        iconWrap.appendChild(el("label", "", "İkon Seç"));
        var iconGrid = el("div", "os-icon-pick-row");
        PICKABLE_ICONS.forEach(function (ic) {
          var b = el("button", "os-icon-pick");
          b.type = "button";
          b.setAttribute("aria-label", "İkon: " + ic);
          b.setAttribute("aria-pressed", ic === selectedIcon ? "true" : "false");
          b.appendChild(makeSvg(ic, 20));
          b.addEventListener("click", function () {
            selectedIcon = ic;
            iconGrid.querySelectorAll(".os-icon-pick").forEach(function (x) {
              x.setAttribute("aria-pressed", x === b ? "true" : "false");
            });
          });
          iconGrid.appendChild(b);
        });
        iconWrap.appendChild(iconGrid);
        form.appendChild(iconWrap);

        var colWrap = el("div", "os-field");
        colWrap.appendChild(el("label", "", "İkon Rengi"));
        var swRow = el("div", "os-swatch-row");
        OS_COLORS.forEach(function (hex) {
          var sw = el("button", "os-swatch");
          sw.type = "button";
          sw.style.background = hex;
          sw.setAttribute("aria-label", "Renk " + hex);
          sw.setAttribute("aria-pressed", hex.toLowerCase() === selectedColor.toLowerCase() ? "true" : "false");
          sw.addEventListener("click", function () {
            selectedColor = hex;
            swRow.querySelectorAll(".os-swatch").forEach(function (x) {
              x.setAttribute("aria-pressed", x === sw ? "true" : "false");
            });
          });
          swRow.appendChild(sw);
        });
        colWrap.appendChild(swRow);
        form.appendChild(colWrap);

        // Layout actions (Pin Widget, Dock Toggle, iOS Home Screen Shortcut)
        var cur = springboardCfg();
        var modKey = "mod:" + mod.id;
        var isPinned = cur.widgets.pinnedModuleId === mod.id;
        var inDock = cur.dock.indexOf(modKey) >= 0;

        var quickRow = el("div", "os-dialog-actions");
        var pinBtn = el("button", "btn-pill" + (isPinned ? " good" : ""), isPinned ? "Widget'ta Sabit ✓" : "Widget Olarak Sabitle");
        pinBtn.type = "button";
        pinBtn.addEventListener("click", function () {
          saveLayout({ widgets: { pinnedModuleId: isPinned ? "" : mod.id } });
          closeModal();
          showToast(isPinned ? "Widget sabitlenmesi kaldırıldı" : mod.title + " ana ekran widget'ına sabitlendi");
        });
        quickRow.appendChild(pinBtn);

        var dockBtn = el("button", "btn-pill", inDock ? "Alt Dock'tan Çıkar" : "Alt Dock'a Ekle");
        dockBtn.type = "button";
        dockBtn.addEventListener("click", function () {
          var nextDock = cur.dock.slice();
          if (inDock) {
            nextDock = nextDock.filter(function (k) { return k !== modKey; });
          } else {
            if (nextDock.length >= 4) nextDock.pop();
            nextDock.push(modKey);
          }
          saveLayout({ dock: nextDock });
          closeModal();
          showToast(inDock ? "Alt dock'tan çıkarıldı" : mod.title + " alt dock'a eklendi");
        });
        quickRow.appendChild(dockBtn);
        form.appendChild(quickRow);

        var baseShortcut = state.data?.iosShortcutBase || "";
        if (baseShortcut) {
          var iosLink = el("a", "btn-pill", "iPhone Ana Ekranına Kısayol Ekle (.mobileconfig)");
          var sep = baseShortcut.indexOf("?") >= 0 ? "&" : "?";
          iosLink.href = baseShortcut + sep + "app=" + encodeURIComponent(mod.slug || mod.id);
          iosLink.style.textDecoration = "none";
          form.appendChild(iosLink);
        }

        var acts = el("div", "os-dialog-actions");
        var saveB = el("button", "btn-pill pri", "Kaydet");
        saveB.type = "submit";
        acts.appendChild(saveB);

        var archConfirm = false;
        var archB = el("button", "btn-pill os-danger-btn", "Uygulamayı Arşivle");
        archB.type = "button";
        archB.addEventListener("click", function () {
          if (!archConfirm) {
            archConfirm = true;
            archB.textContent = "Emin misin? Arşivle";
            return;
          }
          archB.disabled = true;
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), { archived: true })
            .then(function (res) {
              if (res.home) state.data = res.home;
              closeModal();
              if (osState.activeApp === modKey) closeApp();
              renderAllSafe();
              showToast(mod.title + " arşivlendi");
            }).catch(function (err) { archB.disabled = false; showToast(err.message); });
        });
        acts.appendChild(archB);

        var closeB = el("button", "btn-pill", "Kapat");
        closeB.type = "button";
        closeB.addEventListener("click", closeModal);
        acts.appendChild(closeB);
        form.appendChild(acts);

        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var newName = i1.value.trim();
          if (newName.length < 2) return showToast("Uygulama adı en az 2 karakter olmalı.");
          saveB.disabled = true;
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), {
            title: newName,
            icon: selectedIcon,
            color: selectedColor
          }).then(function (res) {
            if (res.home) state.data = res.home;
            closeModal();
            renderAllSafe();
            showToast("Uygulama güncellendi");
          }).catch(function (err) {
            saveB.disabled = false;
            showToast(err.message);
          });
        });

        bodyEl.appendChild(form);
      });
    }

    // ==================== SpringBoard Tile Builder ====================
    function buildAppTileCell(appKey, isDock) {
      var meta = resolveAppMeta(appKey);
      if (!meta) return null;
      var cell = el("div", "os-app-cell" + (osState.newModulePopId && appKey === "mod:" + osState.newModulePopId ? " is-new-pop" : ""));
      cell.setAttribute("data-app-key", appKey);

      var btn = el("button", "os-app-tile");
      btn.type = "button";
      btn.setAttribute("aria-label", meta.title + (meta.badge > 0 ? " (" + meta.badge + " bildirim)" : ""));
      if (meta.sysView !== null) btn.setAttribute("data-view", String(meta.sysView));

      var sq = el("span", "os-squircle");
      sq.style.background = squircleBg(meta.color);
      sq.appendChild(makeSvg(meta.icon, isDock ? 25 : 28));
      if (meta.badge > 0) {
        sq.appendChild(el("span", "os-tile-badge", String(meta.badge > 99 ? "99+" : meta.badge)));
      }
      btn.appendChild(sq);
      btn.appendChild(el("span", "os-tile-label", meta.title));

      // Long press (500ms) activates jiggle mode cleanly without triggering click
      var lpTimer = null;
      var lpTriggered = false;
      var sx = 0, sy = 0;
      btn.addEventListener("pointerdown", function (e) {
        if (isDock) return;
        lpTriggered = false;
        sx = e.clientX; sy = e.clientY;
        clearTimeout(lpTimer);
        lpTimer = setTimeout(function () {
          lpTriggered = true;
          toggleJiggle(true);
        }, 500);
      });
      btn.addEventListener("pointermove", function (e) {
        if (!lpTimer) return;
        if (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8) {
          clearTimeout(lpTimer);
          lpTimer = null;
        }
      });
      function clearLp() { clearTimeout(lpTimer); lpTimer = null; }
      btn.addEventListener("pointerup", clearLp);
      btn.addEventListener("pointercancel", clearLp);

      btn.addEventListener("click", function () {
        if (lpTriggered) { lpTriggered = false; return; }
        if (osState.jiggle) {
          if (meta.isModule && meta.mod) openAppSettingsModal(meta.mod);
          return;
        }
        openApp(appKey, sq);
      });
      cell.appendChild(btn);

      if (!isDock) {
        var editBar = el("div", "os-tile-edit-bar");
        var leftB = el("button", "os-tile-act", "←");
        leftB.type = "button";
        leftB.setAttribute("aria-label", meta.title + " sola taşı");
        leftB.addEventListener("click", function (e) { e.stopPropagation(); moveAppInOrder(appKey, -1); });

        var rightB = el("button", "os-tile-act", "→");
        rightB.type = "button";
        rightB.setAttribute("aria-label", meta.title + " sağa taşı");
        rightB.addEventListener("click", function (e) { e.stopPropagation(); moveAppInOrder(appKey, 1); });

        editBar.appendChild(leftB);
        if (meta.isModule && meta.mod) {
          var optB = el("button", "os-tile-act", "⋯");
          optB.type = "button";
          optB.setAttribute("aria-label", meta.title + " ayarları");
          optB.addEventListener("click", function (e) { e.stopPropagation(); openAppSettingsModal(meta.mod); });
          editBar.appendChild(optB);
        }
        editBar.appendChild(rightB);
        cell.appendChild(editBar);
      }
      return cell;
    }

    function buildAddAppCell() {
      var cell = el("div", "os-app-cell is-add-cell");
      var btn = el("button", "os-app-tile");
      btn.type = "button";
      btn.id = "osAddAppTile";
      btn.setAttribute("aria-label", "Yeni uygulama ekle");
      var sq = el("span", "os-squircle is-add");
      sq.appendChild(makeSvg("plus", 26));
      btn.appendChild(sq);
      btn.appendChild(el("span", "os-tile-label", "Yeni Uygulama"));
      btn.addEventListener("click", openNewAppModal);
      cell.appendChild(btn);
      return cell;
    }

    // ==================== Pinned Widget + SpringBoard Render ====================
    function renderPinnedWidget() {
      if (!pinnedWidgetEl) return;
      pinnedWidgetEl.replaceChildren();
      var mods = modulesList();
      var cfg = springboardCfg();
      var mod = mods.find(function (m) { return m.id === cfg.widgets.pinnedModuleId; }) || mods[0] || null;

      var head = el("div", "os-widget-head");
      head.appendChild(el("span", "os-widget-kicker", mod ? "Sabit Uygulama" : "Uygulama Kur"));
      head.appendChild(el("span", "os-widget-badge", mod ? (mod.kind || "modül").toUpperCase() : "+ Yeni"));
      pinnedWidgetEl.appendChild(head);

      if (!mod) {
        pinnedWidgetEl.appendChild(el("h3", "os-widget-mod-title", "İlk Uygulamanı Oluştur"));
        pinnedWidgetEl.appendChild(el("small", "brand-sub", "Örn. “Bana bir CRM yap” de veya dokun."));
        pinnedWidgetEl.onclick = openNewAppModal;
        return;
      }

      pinnedWidgetEl.appendChild(el("h3", "os-widget-mod-title", mod.title));
      var krow = el("div", "os-widget-mod-kpis");
      (mod.kpis || []).slice(0, 2).forEach(function (k) {
        var box = el("div", "os-widget-kpi");
        box.appendChild(el("small", "", k.label || "Ölçüm"));
        box.appendChild(el("strong", "", k.value ?? "0"));
        krow.appendChild(box);
      });
      pinnedWidgetEl.appendChild(krow);
      pinnedWidgetEl.onclick = function () { openApp("mod:" + mod.id, pinnedWidgetEl); };
    }

    function setActiveDot(pageIdx) {
      osState.activePage = pageIdx;
      var btns = dotsEl.querySelectorAll(".os-dot-btn");
      btns.forEach(function (b, i) {
        if (i === pageIdx) b.setAttribute("aria-current", "true");
        else b.removeAttribute("aria-current");
      });
    }

    function bindPageSnapSync() {
      if (osState.snapObserver) {
        osState.snapObserver.disconnect();
        osState.snapObserver = null;
      }
      var pageNodes = pagesEl.querySelectorAll(".os-page");
      if (!pageNodes.length) return;
      if (!("onscrollsnapchange" in HTMLElement.prototype) && "IntersectionObserver" in window) {
        var obs = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting && en.intersectionRatio >= 0.55) {
              var idx = Number(en.target.getAttribute("data-page-idx") || 0);
              setActiveDot(idx);
            }
          });
        }, { root: pagesEl, threshold: 0.55 });
        pageNodes.forEach(function (p) { obs.observe(p); });
        osState.snapObserver = obs;
      }
    }

    if ("onscrollsnapchange" in HTMLElement.prototype) {
      pagesEl.addEventListener("scrollsnapchange", function (e) {
        if (e.snapTargetInline) {
          var idx = Number(e.snapTargetInline.getAttribute("data-page-idx") || 0);
          setActiveDot(idx);
        }
      });
    }
    var pageScrollRaf = 0;
    pagesEl.addEventListener("scroll", function () {
      if (pageScrollRaf) return;
      pageScrollRaf = requestAnimationFrame(function () {
        pageScrollRaf = 0;
        var w = pagesEl.clientWidth || 1;
        var idx = Math.max(0, Math.round(pagesEl.scrollLeft / w));
        if (idx !== osState.activePage) setActiveDot(idx);
      });
    }, { passive: true });

    function scrollToPage(idx) {
      var target = pagesEl.querySelector('.os-page[data-page-idx="' + idx + '"]');
      if (target && typeof target.scrollIntoView === "function") {
        target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest", inline: "start" });
      }
      setActiveDot(idx);
    }

    function renderSpringboard() {
      renderPinnedWidget();
      var cfg = springboardCfg();
      var items = cfg.order.slice();
      items.push("__add__");

      var perPage = 12;
      var pages = [];
      for (var i = 0; i < items.length; i += perPage) {
        pages.push(items.slice(i, i + perPage));
      }
      if (!pages.length) pages.push(["__add__"]);

      pagesEl.replaceChildren();
      dotsEl.replaceChildren();

      pages.forEach(function (chunk, pIdx) {
        var page = el("div", "os-page");
        page.setAttribute("data-page-idx", String(pIdx));
        var grid = el("div", "os-icon-grid");
        chunk.forEach(function (k) {
          var cell = k === "__add__" ? buildAddAppCell() : buildAppTileCell(k, false);
          if (cell) grid.appendChild(cell);
        });
        page.appendChild(grid);
        pagesEl.appendChild(page);

        var dot = el("button", "os-dot-btn");
        dot.type = "button";
        dot.setAttribute("aria-label", "Sayfa " + (pIdx + 1));
        if (pIdx === Math.min(osState.activePage, pages.length - 1)) dot.setAttribute("aria-current", "true");
        dot.appendChild(el("span"));
        dot.addEventListener("click", function () { scrollToPage(pIdx); });
        dotsEl.appendChild(dot);
      });

      dockEl.replaceChildren();
      cfg.dock.forEach(function (k) {
        var dCell = buildAppTileCell(k, true);
        if (dCell) dockEl.appendChild(dCell);
      });

      bindPageSnapSync();
    }

    function highlightNewModuleIcon(modId, label) {
      osState.newModulePopId = modId;
      renderAllSafe();
      var cfg = springboardCfg();
      var idx = cfg.order.indexOf("mod:" + modId);
      if (idx >= 0) {
        var pIdx = Math.floor(idx / 12);
        scrollToPage(pIdx);
      }
      showToast((label || "Yeni uygulama") + " ana ekrana eklendi");
      setTimeout(function () {
        if (osState.newModulePopId === modId) {
          osState.newModulePopId = "";
          document.querySelectorAll(".os-app-cell.is-new-pop").forEach(function (n) { n.classList.remove("is-new-pop"); });
        }
      }, 1500);
    }

    function renderAllSafe() {
      if (typeof ctx.renderAll === "function") ctx.renderAll();
    }

    // ==================== Spotlight & In-App Assistant Wiring ====================
    if (spotForm && spotInput) {
      spotForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = spotInput.value.trim();
        if (msg.length < 2) { showToast("En az iki karakter yaz."); return; }
        spotInput.value = "";
        sendPrompt(msg, "text", false, "");
      });
    }
    if (spotVoiceBtn) {
      spotVoiceBtn.addEventListener("click", function () {
        openApp("asistan");
        startLiveVoice();
      });
    }

    if (modDockForm && modAskInput) {
      modDockForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var msg = modAskInput.value.trim();
        if (msg.length < 2) { showToast("En az iki karakter yaz."); return; }
        var mid = modDockForm.dataset.modId || "";
        modAskInput.value = "";
        sendPrompt(msg, "text", false, mid).then(function (res) {
          if (res && res.reply && mid && osState.activeApp === "mod:" + mid) {
            osState.lastModReply = res.reply;
            osState.lastModReplyFor = mid;
            renderModulePane(resolveAppMeta(osState.activeApp));
          }
        });
      });
    }
    if (modVoiceBtn) {
      modVoiceBtn.addEventListener("click", function () {
        openApp("asistan");
        startLiveVoice();
      });
    }

    // Deep link ?app=... on initial launch
    function handleInitialDeepLink() {
      if (osState.didInitialDeepLink) return;
      var target = String(B.initialApp || "").trim();
      if (!target) {
        osState.didInitialDeepLink = true;
        return;
      }
      var low = target.toLowerCase();
      if (["asistan", "posta", "akis", "notlar", "medya"].indexOf(low) >= 0) {
        osState.didInitialDeepLink = true;
        openApp(low);
        return;
      }
      var match = modulesList().find(function (m) { return m.id === target || m.slug === target; });
      if (match) {
        osState.didInitialDeepLink = true;
        openApp("mod:" + match.id);
      } else if (state.data && Array.isArray(state.data.modules)) {
        osState.didInitialDeepLink = true;
      }
    }

    return {
      render: function () {
        renderSpringboard();
        if (osState.activeApp) {
          var meta = resolveAppMeta(osState.activeApp);
          if (meta && meta.key === "medya") {
            renderMediaPane(meta);
          } else if (meta && meta.sysView === null) {
            renderModulePane(meta);
          }
        }
        handleInitialDeepLink();
      },
      onPromptComplete: function (res, sourceAppKey) {
        if (!res) return;
        if (res.createdModuleId) {
          var created = modulesList().find(function (m) { return m.id === res.createdModuleId; });
          if (!osState.activeApp) {
            highlightNewModuleIcon(res.createdModuleId, created?.title);
          } else {
            showToast((created?.title || "Yeni uygulama") + " ana ekrana eklendi");
          }
        } else if (res.mediaItem && res.mediaItem.assetId) {
          showToast("Yeni görsel Medya galerisine eklendi");
        } else if (res.touchedModuleId && (!sourceAppKey || sourceAppKey !== "mod:" + res.touchedModuleId)) {
          var touched = modulesList().find(function (m) { return m.id === res.touchedModuleId; });
          if (touched) showToast(touched.title + " güncellendi");
        }
        if (sourceAppKey && String(sourceAppKey).indexOf("mod:") === 0 && res.reply) {
          osState.lastModReply = res.reply;
          osState.lastModReplyFor = sourceAppKey.slice(4);
        }
      },
      openView: function (viewIdx) {
        var key = viewIdx === 1 ? "posta" : viewIdx === 2 ? "akis" : "asistan";
        if (osState.activeApp !== key) openApp(key);
      },
      syncSystemHeader: function (viewIdx) {
        if (!osState.activeApp) return;
        applySystemStageChrome(viewIdx);
      },
      openMediaPreview: function (item) {
        openMediaPreview(item);
      },
      openAppKey: function (key) {
        openApp(key);
      },
      activeAppKey: function () {
        return osState.activeApp;
      }
    };
  }

  global.GitmappAgentOS = { init: init };
})(window);
