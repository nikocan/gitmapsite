/* Gitmapp Agent OS — Apple SpringBoard, Android Material 3 & Domain Runtime (v9.15.0) */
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
    back: ["M15 18l-6-6 6-6"],
    droplet: ["M12 2.7l5.3 6.2a7 7 0 1 1-10.6 0L12 2.7z", "M9.5 14.5a3 3 0 0 0 2.5 2.5"],
    pill: ["M10.5 20.5 19 12a4.95 4.95 0 1 0-7-7L3.5 13.5a4.95 4.95 0 1 0 7 7z", "M8.5 8.5l7 7"],
    moon: ["M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"],
    pulse: ["M3 12h4l2.2-5.5L13 18l2.5-6H21", "M12 21s-6.5-4.2-8.5-8.2A4.8 4.8 0 0 1 12 7.2a4.8 4.8 0 0 1 8.5 5.6"],
    nutrition: ["M12 20c4.5 0 7-3.4 7-7.5 0-3.2-2-5.5-4.5-5.5-1.1 0-1.9.4-2.5 1-.6-.6-1.4-1-2.5-1C7 7 5 9.3 5 12.5 5 16.6 7.5 20 12 20z", "M12 7c0-2.2 1.5-3.8 3.5-4"],
    stethoscope: ["M4 4v5a4 4 0 0 0 8 0V4", "M8 13v3a5 5 0 0 0 10 0v-2", "M18 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
    mind: ["M12 3a6 6 0 0 0-6 6c0 2.6 1.7 4.8 4 5.6V19h4v-4.4c2.3-.8 4-3 4-5.6a6 6 0 0 0-6-6z", "M9.5 9.5a2.5 2.5 0 0 1 5 0"],
    flame: ["M12 22c4.4 0 7-3 7-6.8 0-2.7-1.4-4.7-3.2-6.4-.5 2-1.9 3-3.2 2.4.7-2.6-.1-5.6-2.4-7.7-.2 3-2 4.8-3.4 6.7C5.6 11.7 5 13.4 5 15.2 5 19 7.6 22 12 22z"],
    runner: ["M15 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "M6 17l3-4 4 1 3-4", "M10 10l4-1 3 3", "M9 21l2-5", "M17 18l-2-4"],
    dumbbell: ["M6 7v10", "M18 7v10", "M3 9v6", "M21 9v6", "M6 12h12"],
    receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2V3z", "M9 8h6", "M9 12h6", "M9 16h4"],
    coins: ["M11 10a6 3 0 1 0 0-6 6 3 0 0 0 0 6z", "M5 7v8c0 1.66 2.69 3 6 3s6-1.34 6-3V7", "M5 11c0 1.66 2.69 3 6 3s6-1.34 6-3"],
    truck: ["M3 6h11v9H3z", "M14 9h4l3 3v3h-7z", "M7 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z", "M17 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"],
    building: ["M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16", "M16 11h4v10", "M2 21h20", "M8 7h2M12 7h2M8 11h2M12 11h2M8 15h2M12 15h2"],
    camera: ["M4 8h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z", "M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"],
    music: ["M9 18V6l10-2v12", "M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M16 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
    palette: ["M12 3a9 9 0 0 0 0 18 1.5 1.5 0 0 0 1.5-1.5c0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1A1.5 1.5 0 0 1 14.2 16H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8z", "M7.5 11.5h.01", "M10.5 8h.01", "M14.5 8h.01"],
    shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"],
    bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9", "M13.73 21a2 2 0 0 1-3.46 0"],
    compass: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z"],
    briefcase: ["M4 7h16v12H4z", "M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2", "M4 12h16"],
    search: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "M21 21l-4.35-4.35"],
    edit: ["M12 20h9", "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"],
    sliders: ["M4 21v-7", "M4 10V3", "M12 21v-9", "M12 8V3", "M20 21v-5", "M20 12V3", "M2 14h4", "M10 8h4", "M18 16h4"],
    table: ["M3 5h18v14H3z", "M3 10h18", "M9 10v9", "M15 10v9"],
    columns: ["M3 5h5v14H3z", "M10 5h4v10h-4z", "M16 5h5v12h-5z"],
    clock: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z", "M12 6v6l4 2"],
    rocket: ["M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z", "M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z", "M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0", "M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"],
    checkCircle: ["M22 11.08V12a10 10 0 1 1-5.93-9.14", "M22 4L12 14.01l-3-3"],
    fileText: ["M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z", "M14 2v6h6", "M16 13H8", "M16 17H8", "M10 9H8"],
    inbox: ["M22 12h-6l-2 3h-4l-2-3H2", "M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"]
  };

  var OS_COLORS = ["#0A84FF", "#2563EB", "#FF6B2B", "#FF2D55", "#34C759", "#7C3AED", "#F59E0B", "#0EA5E9", "#14B8A6", "#EC4899"];
  var PICKABLE_ICONS = [
    "heart", "droplet", "pill", "pulse", "moon", "nutrition", "stethoscope", "flame", "runner", "dumbbell",
    "users", "chart", "wallet", "receipt", "box", "calendar", "check", "note", "mail", "sparkles", "image", "globe", "book", "gamepad", "grid"
  ];
  var CERAMIC_ICONS = new Set(["heart", "pulse", "stethoscope", "pill", "droplet", "nutrition", "calendar"]);
  var STATUS_LABELS = {
    acik: "Açık",
    tamamlandi: "Tamamlandı",
    acil: "Acil",
    kapali: "Kapalı",
    kazanildi: "Kazanıldı"
  };

  function inferModuleVisual(mod) {
    var curIcon = String(mod && mod.icon || "").trim();
    if (curIcon && curIcon !== "grid") {
      return { icon: curIcon, color: mod.color || "#2563eb" };
    }
    var txt = String((mod && mod.title) || "") + " " + String((mod && mod.slug) || "") + " " + String((mod && mod.description) || "");
    var low = txt.toLocaleLowerCase("tr");
    if (/(^|\W)(su|hidrasyon|water|bardak)(\W|$)/.test(low)) return { icon: "droplet", color: "#0EA5E9" };
    if (/(ila[cç]|vitamin|takviye|re[cç]ete|doz)/.test(low)) return { icon: "pill", color: "#FF375F" };
    if (/(uyku|dinlenme|horlama)/.test(low)) return { icon: "moon", color: "#5E5CE6" };
    if (/(tansiyon|nab[ıi]z|ekg|[sş]eker|glukoz|kalp|vital)/.test(low)) return { icon: "pulse", color: "#FF2D55" };
    if (/(kalori|beslenme|diyet|makro|[oö][gğ][uü]n|karbonhidrat)/.test(low)) return { icon: "nutrition", color: "#34C759" };
    if (/(klinik|doktor|muayene|tahlil|di[sş]|sa[gğ]l[ıi]k|hasta)/.test(low)) return { icon: "stethoscope", color: "#FF2D55" };
    if (/(meditasyon|nefes|zihin|odak|ruh)/.test(low)) return { icon: "mind", color: "#14B8A6" };
    if (/(ko[sş]u|ad[ıi]m|y[uü]r[uü]y[uü][sş]|kardiyo)/.test(low)) return { icon: "runner", color: "#30D158" };
    if (/(antrenman|egzersiz|fitness|salon|kas|yoga|pilates|spor)/.test(low)) return { icon: "dumbbell", color: "#FF6B2B" };
    if (/(kasa|nakit|gelir|gider|tahsilat|b[uü]t[cç]e|c[uü]zdan)/.test(low)) return { icon: "wallet", color: "#7C3AED" };
    if (/(fatura|makbuz|fi[sş]|vergi)/.test(low)) return { icon: "receipt", color: "#2563EB" };
    if (/(stok|envanter|depo|raf|[uü]r[uü]n|barkod)/.test(low)) return { icon: "box", color: "#D97706" };
    if (/(m[uü][sş]teri|crm|sat[ıi][sş]|f[ıi]rsat|teklif)/.test(low)) return { icon: "users", color: "#0284C7" };
    if (/(randevu|takvim|toplant[ıi])/.test(low)) return { icon: "calendar", color: "#F43F5E" };
    return { icon: curIcon || "grid", color: (mod && mod.color) || "#2563eb" };
  }

  function hapticTap(ms) {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      try { navigator.vibrate(ms || 6); } catch {}
    }
  }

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
    svg.setAttribute("stroke-width", "2.05");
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

  function applySquircleStyle(sqEl, meta) {
    if (!sqEl || !meta) return;
    sqEl.classList.remove("is-ceramic", "is-signature");
    sqEl.style.color = "#ffffff";
    if (meta.key === "asistan") {
      sqEl.classList.add("is-signature");
      sqEl.style.background = "";
      return;
    }
    if (CERAMIC_ICONS.has(meta.icon)) {
      sqEl.classList.add("is-ceramic");
      sqEl.style.background = "";
      sqEl.style.color = meta.color || "#E11D48";
      return;
    }
    sqEl.style.background = squircleBg(meta.color);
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

  function formatRecordDate(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    var iso = s.indexOf("T") >= 0 ? s : s.replace(" ", "T");
    var d = new Date(iso);
    if (isNaN(d.getTime())) return s.slice(0, 16);
    var months = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    return d.getDate() + " " + months[d.getMonth()] + " · " + hh + ":" + mm;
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
      modalEl.removeAttribute("data-app-theme");
    });
    if (modalCloseBtn) {
      modalCloseBtn.addEventListener("click", function () {
        if (modalEl.open) modalEl.close("");
      });
    }

    function openModal(title, buildFn) {
      var activeTheme = stageEl && stageEl.classList.contains("on") ? stageEl.getAttribute("data-app-theme") : "";
      if (activeTheme) modalEl.setAttribute("data-app-theme", activeTheme);
      else modalEl.removeAttribute("data-app-theme");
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
        var vis = inferModuleVisual(mod);
        return {
          key: appKey,
          title: mod.title || "Uygulama",
          icon: vis.icon,
          color: vis.color,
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
      applySquircleStyle(navIcoEl, meta);
      navIcoEl.replaceChildren(makeSvg(meta.icon, 14));
      navTitleEl.textContent = meta.title;
      sysSegWrap.hidden = false;
      pagerEl.hidden = false;
      if (chatDockEl) chatDockEl.hidden = viewIdx !== 0;
      modPaneEl.hidden = true;
      stageEl.removeAttribute("data-app-theme");
      navActionsEl.replaceChildren();
      if (viewIdx === 0) {
        var newAppBtn = el("button", "os-nav-btn pri");
        newAppBtn.type = "button";
        newAppBtn.appendChild(makeSvg("plus", 15));
        newAppBtn.appendChild(el("span", "", "Uygulama"));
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
        stageEl.removeAttribute("data-app-theme");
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
        applySquircleStyle(navIcoEl, meta);
        navIcoEl.replaceChildren(makeSvg(meta.icon, 15));
        navTitleEl.textContent = meta.title;
        navActionsEl.replaceChildren();
        sysSegWrap.hidden = true;
        pagerEl.hidden = true;
        if (chatDockEl) chatDockEl.hidden = true;
        modPaneEl.hidden = false;
        if (meta.key === "medya") {
          stageEl.removeAttribute("data-app-theme");
          renderMediaPane();
        } else if (meta.isLinkedApp) {
          stageEl.removeAttribute("data-app-theme");
          renderLinkedAppPane(meta);
        } else {
          renderModulePane(meta);
        }
      }
    }

    var linkedBridgeCleanup = null;
    function clearLinkedBridge() {
      if (typeof linkedBridgeCleanup === "function") {
        try { linkedBridgeCleanup(); } catch {}
        linkedBridgeCleanup = null;
      }
    }

    function openApp(appKey, sourceEl) {
      var meta = resolveAppMeta(appKey);
      if (!meta) return;
      clearLinkedBridge();
      if (osState.jiggle) { toggleJiggle(false); }
      if (osState.activeApp !== appKey && modAskInput) {
        modAskInput.value = "";
      }
      osState.activeApp = appKey;
      osState.modSearch = "";
      osState.modStatusFilter = "all";
      runViewTransition(syncStageDom, sourceEl || null, navTitleEl);
    }

    function closeApp() {
      if (!osState.activeApp) return;
      clearLinkedBridge();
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
      clearLinkedBridge();
      navActionsEl.replaceChildren();
      modScrollEl.replaceChildren();
      if (!lapp) return;
      modDockForm.dataset.modId = "";

      var studioBtn = el("button", "os-nav-btn", "Stüdyo’da Düzenle");
      studioBtn.type = "button";
      studioBtn.setAttribute("aria-label", (lapp.title || lapp.appTitle || "Projeyi") + " Stüdyo’da düzenle");
      studioBtn.addEventListener("click", function () {
        var base = String(B.siteUrl || "https://gitmapp.com").replace(/\/$/, "");
        window.open(base + "/#studyo?app=" + encodeURIComponent(lapp.appId), "_blank", "noopener");
      });
      navActionsEl.appendChild(studioBtn);

      var refBtn = el("button", "os-nav-btn", "Yenile");
      refBtn.type = "button";
      refBtn.addEventListener("click", function () { renderLinkedAppPane(meta); });
      navActionsEl.appendChild(refBtn);

      var linkedModule = modulesList().find(function (m) { return m.customStyle?.mobileLabApp === lapp.appId; });
      if (linkedModule) {
        var recordsBtn = el("button", "os-nav-btn", "Kayıtlar");
        recordsBtn.type = "button";
        recordsBtn.addEventListener("click", function () { openApp("mod:" + linkedModule.id, recordsBtn); });
        navActionsEl.appendChild(recordsBtn);
      }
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

      var bridgeNonce = "bn_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 12);
      var activeModuleId = linkedModule?.id || "";

      function resolveBridgeModuleId() {
        if (activeModuleId) return activeModuleId;
        var mMatch = modulesList().find(function (m) { return m.customStyle?.mobileLabApp === lapp.appId; });
        if (mMatch) { activeModuleId = mMatch.id; return mMatch.id; }
        var first = modulesList()[0];
        return first ? first.id : "";
      }

      function replyBridge(reqId, result, errorMsg) {
        try {
          if (frame.contentWindow) {
            frame.contentWindow.postMessage({
              __gmAgentBridgeReply: true,
              nonce: bridgeNonce,
              reqId: reqId,
              ...(errorMsg ? { error: errorMsg } : { result: result }),
            }, "*");
          }
        } catch {}
      }

      function onBridgeMessage(ev) {
        if (ev.source !== frame.contentWindow) return;
        var d = ev.data;
        if (!d || d.__gmAgentBridge !== true || d.nonce !== bridgeNonce) return;
        var reqId = String(d.reqId || "");
        var action = String(d.action || "");
        var payload = d.payload && typeof d.payload === "object" ? d.payload : {};

        if (action === "records.list") {
          var mid = resolveBridgeModuleId();
          var modObj = modulesList().find(function (m) { return m.id === mid; }) || null;
          replyBridge(reqId, { module: modObj ? { id: modObj.id, title: modObj.title, fields: modObj.fields } : null, records: modObj?.records || [] });
          return;
        }
        if (action === "records.add") {
          var addMid = resolveBridgeModuleId();
          if (!addMid) { replyBridge(reqId, null, "Bağlı kayıt modülü bulunamadı."); return; }
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(addMid) + "/records", {
            title: String(payload.title || "").slice(0, 160),
            status: String(payload.status || "acik").slice(0, 30),
            ...(payload.amountTl !== undefined ? { amountTl: payload.amountTl } : {}),
            ...(payload.amountKurus !== undefined ? { amountKurus: payload.amountKurus } : {}),
            data: payload.data && typeof payload.data === "object" ? payload.data : {},
          }).then(function (res) {
            if (res.home) state.data = res.home;
            replyBridge(reqId, { record: res.record || null });
          }).catch(function (err) {
            replyBridge(reqId, null, err.message || "Kayıt eklenemedi.");
          });
          return;
        }
        if (action === "records.update") {
          var ridVal = String(payload.recordId || "").trim();
          if (!ridVal) { replyBridge(reqId, null, "Kayıt kimliği gerekli."); return; }
          var pObj = payload.patch && typeof payload.patch === "object" ? payload.patch : {};
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/records/" + encodeURIComponent(ridVal), pObj)
            .then(function (res) {
              if (res.home) state.data = res.home;
              replyBridge(reqId, { ok: true });
            }).catch(function (err) {
              replyBridge(reqId, null, err.message || "Kayıt güncellenemedi.");
            });
          return;
        }
        if (action === "ask") {
          var msgText = String(payload.message || "").trim();
          if (msgText.length < 2) { replyBridge(reqId, null, "Kısa bir mesaj yazın."); return; }
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/speak", {
            text: msgText.slice(0, 2000),
            channel: "text",
            moduleId: resolveBridgeModuleId(),
          }).then(function (res) {
            if (res.home) state.data = res.home;
            replyBridge(reqId, { reply: res.reply || "", surface: res.surface || null, intent: res.intent || "" });
          }).catch(function (err) {
            replyBridge(reqId, null, err.message || "Asistan yanıt veremedi.");
          });
          return;
        }
        replyBridge(reqId, null, "Desteklenmeyen köprü eylemi.");
      }

      window.addEventListener("message", onBridgeMessage);
      linkedBridgeCleanup = function () {
        window.removeEventListener("message", onBridgeMessage);
      };

      apiReq("GET", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/linked-apps/" + encodeURIComponent(lapp.appId) + "/render?format=json&bridge=1&nonce=" + encodeURIComponent(bridgeNonce))
        .then(function (res) {
          if (res.linkedModuleId) activeModuleId = res.linkedModuleId;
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

    function detectModuleDomain(mod) {
      var raw = (
        String(mod?.title || "") + " " +
        String(mod?.slug || "") + " " +
        String(mod?.description || "") + " " +
        String(mod?.icon || "") + " " +
        String(mod?.kind || "")
      ).toLocaleLowerCase("tr");
      var isAndroid = document.documentElement.getAttribute("data-platform-style") === "android";
      var healthLabel = isAndroid ? "Material 3 Sağlık" : "Apple Health Tarzı";
      if (/(droplet|\bsu\b|hidrasyon|bardak|water)/.test(raw)) {
        return {
          domain: "health", sub: "hydration", badge: healthLabel, title: "Günlük Su & Hidrasyon",
          accent: "#0EA5E9", unit: "ml", target: 2500, defaultStep: 250,
          quickLogs: [
            { label: "+250 ml Bardak", title: "250 ml Su İçildi", val: 250, status: "tamamlandi" },
            { label: "+500 ml Şişe", title: "500 ml Su İçildi", val: 500, status: "tamamlandi" }
          ]
        };
      }
      if (/(pill|ila[cç]|vitamin|takviye|re[cç]ete|doz)/.test(raw)) {
        return {
          domain: "health", sub: "medication", badge: healthLabel, title: "İlaç & Takviye Takibi",
          accent: "#FF375F", unit: "doz", target: 3, defaultStep: 1,
          quickLogs: [
            { label: "✓ Doz Alındı", title: "Günlük İlaç Dozu Alındı", val: 1, status: "tamamlandi" },
            { label: "+ Vitamin", title: "Vitamin / Takviye Alındı", val: 1, status: "tamamlandi" }
          ]
        };
      }
      if (/(moon|uyku|dinlenme)/.test(raw)) {
        return {
          domain: "health", sub: "sleep", badge: healthLabel, title: "Uyku & Toparlanma",
          accent: "#5E5CE6", unit: "saat", target: 8, defaultStep: 7.5,
          quickLogs: [
            { label: "☾ 7.5 sa Uyku", title: "7.5 saat Kaliteli Uyku", val: 7.5, status: "tamamlandi" },
            { label: "+ Dinç Uyanış", title: "8 saat Dinç Uyanış", val: 8, status: "tamamlandi" }
          ]
        };
      }
      if (/(pulse|tansiyon|nab[ıi]z|ekg|[sş]eker|glukoz|kalp|vital)/.test(raw)) {
        return {
          domain: "health", sub: "vitals", badge: healthLabel, title: "Kalp & Vital Ölçümler",
          accent: "#FF2D55", unit: "ölçüm", target: 2, defaultStep: 1,
          quickLogs: [
            { label: "♡ 120/80 Normal", title: "Tansiyon 120/80 mmHg Normal", val: 1, status: "tamamlandi" },
            { label: "+ Nabız 72", title: "Dinlenme Nabzı 72 bpm", val: 1, status: "tamamlandi" }
          ]
        };
      }
      if (/(nutrition|kalori|beslenme|diyet|makro|[oö][gğ][uü]n)/.test(raw)) {
        return {
          domain: "health", sub: "nutrition", badge: healthLabel, title: "Beslenme & Makro Dengesi",
          accent: "#34C759", unit: "öğün", target: 3, defaultStep: 1,
          quickLogs: [
            { label: "+ Sağlıklı Öğün", title: "Dengeli Öğün Kaydı", val: 1, status: "tamamlandi" },
            { label: "+ Ara Öğün", title: "Hafif Protein Ara Öğün", val: 1, status: "tamamlandi" }
          ]
        };
      }
      if (/(stethoscope|heart|klinik|doktor|muayene|tahlil|hasta|sa[gğ]l[ıi]k)/.test(raw)) {
        return {
          domain: "health", sub: "clinic", badge: healthLabel, title: "Sağlık & Vital Özeti",
          accent: "#FF2D55", unit: "kayıt", target: 4, defaultStep: 1,
          quickLogs: [
            { label: "+ Sağlık Kaydı", title: "Günlük Sağlık Kontrolü", val: 1, status: "tamamlandi" },
            { label: "✓ Tahlil Normal", title: "Tahlil Sonucu Normal", val: 1, status: "tamamlandi" }
          ]
        };
      }
      if (/(dumbbell|runner|flame|antrenman|egzersiz|fitness|ko[sş]u|ad[ıi]m|spor|pilates|yoga)/.test(raw)) {
        return {
          domain: "health", sub: "workout", badge: isAndroid ? "Material 3 Fitness" : "Aktivite Halkası", title: "Günlük Hareket & Egzersiz",
          accent: "#FF6B2B", unit: "dk", target: 45, defaultStep: 30,
          quickLogs: [
            { label: "+30 dk Antrenman", title: "30 dk Antrenman Tamamlandı", val: 30, status: "tamamlandi" },
            { label: "+2.500 Adım", title: "20 dk Tempolu Yürüyüş", val: 20, status: "tamamlandi" }
          ]
        };
      }
      if (mod?.kind === "erp" || /(wallet|receipt|coins|kasa|nakit|b[uü]t[cç]e|fatura)/.test(raw)) {
        return {
          domain: "finance", sub: "finance", badge: "Nakit & Bilanço", title: "Finansal Akış Özeti",
          accent: "#7C3AED", unit: "işlem", target: Math.max(4, (mod?.records || []).length), defaultStep: 1,
          quickLogs: [
            { label: "+ Tahsilat Notu", title: "Tahsilat Kaydı Eklendi", val: 1, status: "tamamlandi" },
            { label: "+ Yeni Hareket", openModal: true }
          ]
        };
      }
      return null;
    }

    function extractRecordMetric(rec, cfg) {
      var data = rec?.data || {};
      var direct = Number(data.miktar ?? data.ml ?? data.sure ?? data.dk ?? data.doz ?? data.deger ?? NaN);
      if (Number.isFinite(direct) && direct > 0) return direct;
      var m = String(rec?.title || "").match(/(\d+(?:[.,]\d+)?)\s*(ml|dk|saat|sa|adım|adim|doz|kcal)/i);
      if (m) {
        var parsed = Number(String(m[1]).replace(",", "."));
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
      return cfg.defaultStep || 1;
    }

    function buildDomainHero(mod, cfg) {
      if (!cfg) return null;
      var recs = Array.isArray(mod.records) ? mod.records : [];
      var totalVal = 0;
      var doneCount = 0;
      recs.forEach(function (r) {
        if (isDoneStatus(r.status)) doneCount++;
        totalVal += extractRecordMetric(r, cfg);
      });
      var metricTotal = (cfg.sub === "hydration" || cfg.sub === "workout" || cfg.sub === "sleep")
        ? Math.round(totalVal * 10) / 10
        : (recs.length ? doneCount : 0);
      var denom = Math.max(cfg.target || 1, 1);
      var pct = Math.min(100, Math.round((metricTotal / denom) * 100));
      if (recs.length > 0 && pct < 8) pct = 8;

      var hero = el("section", "os-domain-hero");
      hero.setAttribute("data-domain", cfg.domain);
      hero.setAttribute("aria-label", cfg.title);
      hero.style.setProperty("--domain-accent", cfg.accent);

      var head = el("div", "os-domain-head");
      var hLeft = el("div", "os-domain-head-copy");
      hLeft.appendChild(el("span", "os-domain-kicker", cfg.badge));
      hLeft.appendChild(el("h3", "os-domain-title", cfg.title));
      hLeft.appendChild(el("p", "os-domain-sub", "Hedef: " + cfg.target + " " + cfg.unit + " · Canlı özet"));
      head.appendChild(hLeft);
      head.appendChild(el("span", "tag blue", pct + "%"));

      var main = el("div", "os-domain-main");
      var sumRow = el("div", "os-domain-summary-row");
      var ringWrap = el("div", "os-ring-wrap");
      var prog = document.createElement("progress");
      prog.className = "os-ring";
      prog.value = pct;
      prog.max = 100;
      prog.style.setProperty("--ring-val", String(pct));
      prog.setAttribute("aria-label", cfg.title + " ilerlemesi");
      prog.setAttribute("aria-valuetext", "%" + pct + " (" + metricTotal + " / " + cfg.target + " " + cfg.unit + ")");
      var rCenter = el("div", "os-ring-center");
      rCenter.appendChild(el("strong", "", pct + "%"));
      rCenter.appendChild(el("small", "", metricTotal + " " + cfg.unit));
      ringWrap.appendChild(prog);
      ringWrap.appendChild(rCenter);
      sumRow.appendChild(ringWrap);
      sumRow.appendChild(head);
      main.appendChild(sumRow);

      var vGrid = el("div", "os-vital-grid");
      var t1 = el("div", "os-vital-tile");
      t1.appendChild(el("small", "", "Bugünkü Durum"));
      t1.appendChild(el("strong", "", metricTotal + " / " + cfg.target + " " + cfg.unit));
      var t2 = el("div", "os-vital-tile");
      t2.appendChild(el("small", "", "Son Kayıt"));
      t2.appendChild(el("strong", "", recs[0]?.title ? String(recs[0].title) : "Hazır"));
      var t3 = el("div", "os-vital-tile");
      t3.appendChild(el("small", "", "Tamamlanan"));
      t3.appendChild(el("strong", "", doneCount + " / " + recs.length));
      var t4 = el("div", "os-vital-tile");
      t4.appendChild(el("small", "", "Kalan Hedef"));
      t4.appendChild(el("strong", "", Math.max(0, Math.round((cfg.target - metricTotal) * 10) / 10) + " " + cfg.unit));
      vGrid.appendChild(t1);
      vGrid.appendChild(t2);
      vGrid.appendChild(t3);
      vGrid.appendChild(t4);
      main.appendChild(vGrid);
      hero.appendChild(main);

      // 7-day rounded trend bars
      var dayNames = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
      var now = new Date();
      var dayBuckets = [];
      for (var dOff = 6; dOff >= 0; dOff--) {
        var dt = new Date(now.getTime() - dOff * 86400000);
        var keyIso = dt.toISOString().slice(0, 10);
        dayBuckets.push({ label: dOff === 0 ? "Bugün" : dayNames[dt.getDay()], key: keyIso, count: 0 });
      }
      recs.forEach(function (r) {
        var rawDate = String(r.updated || r.created || "").slice(0, 10);
        var hit = dayBuckets.find(function (b) { return b.key === rawDate; }) || dayBuckets[6];
        if (hit) hit.count += extractRecordMetric(r, cfg);
      });
      var maxBar = Math.max.apply(null, dayBuckets.map(function (b) { return b.count; }).concat([1]));
      var bars = el("div", "os-health-bars");
      bars.setAttribute("aria-label", "7 günlük aktivite grafiği");
      dayBuckets.forEach(function (b) {
        var col = el("div", "os-hbar-col");
        var track = el("div", "os-hbar-track");
        var fill = el("div", "os-hbar-fill");
        var hPct = b.count > 0 ? Math.max(20, Math.round((b.count / maxBar) * 100)) : 12;
        fill.style.height = hPct + "%";
        track.appendChild(fill);
        col.appendChild(track);
        col.appendChild(el("span", "os-hbar-day", b.label));
        bars.appendChild(col);
      });
      hero.appendChild(bars);

      // 1-Tap Thumb Quick-Log Pills
      var qRow = el("div", "os-quicklog-row");
      cfg.quickLogs.forEach(function (ql) {
        var qb = el("button", "os-quicklog-btn", ql.label);
        qb.type = "button";
        qb.addEventListener("click", function () {
          hapticTap(10);
          if (ql.openModal) { openRecordModal(mod, null); return; }
          qb.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/records", {
            title: ql.title,
            status: ql.status || "tamamlandi",
            data: { miktar: ql.val, birim: cfg.unit, hizli: true }
          }).then(function (res) {
            if (res.home) state.data = res.home;
            renderAllSafe();
            showToast(ql.label + " kaydedildi");
          }).catch(function (err) {
            qb.disabled = false;
            showToast(err.message || "Kayıt eklenemedi");
          });
        });
        qRow.appendChild(qb);
      });
      hero.appendChild(qRow);
      return hero;
    }

    function renderModulePane(meta) {
      var mod = meta.mod;
      navActionsEl.replaceChildren();

      if (mod) {
        var addRecBtn = el("button", "os-nav-btn pri");
        addRecBtn.type = "button";
        addRecBtn.setAttribute("aria-label", "Yeni kayıt ekle");
        addRecBtn.appendChild(makeSvg("plus", 15));
        addRecBtn.appendChild(el("span", "", "Ekle"));
        addRecBtn.addEventListener("click", function () { openRecordModal(mod, null); });
        navActionsEl.appendChild(addRecBtn);

        var ruleBtn = el("button", "os-nav-btn is-icon");
        ruleBtn.type = "button";
        ruleBtn.setAttribute("aria-label", "Sınır kurallarını yönet" + (mod.ruleBreachCount ? " (" + mod.ruleBreachCount + " uyarı)" : ""));
        ruleBtn.title = "Kurallar";
        ruleBtn.appendChild(makeSvg("sliders", 17));
        if (mod.ruleBreachCount) {
          ruleBtn.appendChild(el("span", "os-nav-dot", String(mod.ruleBreachCount > 9 ? "9+" : mod.ruleBreachCount)));
        }
        ruleBtn.addEventListener("click", function () { openRulesModal(mod); });
        navActionsEl.appendChild(ruleBtn);

        var setBtn = el("button", "os-nav-btn is-icon");
        setBtn.type = "button";
        setBtn.setAttribute("aria-label", "Uygulama ayarları");
        setBtn.title = "Uygulama ayarları";
        setBtn.appendChild(makeSvg("settings", 17));
        setBtn.addEventListener("click", function () { openAppSettingsModal(mod); });
        navActionsEl.appendChild(setBtn);
      } else if (meta.key === "notlar") {
        var addNoteBtn = el("button", "os-nav-btn pri");
        addNoteBtn.type = "button";
        addNoteBtn.appendChild(makeSvg("plus", 15));
        addNoteBtn.appendChild(el("span", "", "Not"));
        addNoteBtn.addEventListener("click", function () { createQuickNoteFlow(); });
        navActionsEl.appendChild(addNoteBtn);
      }

      modScrollEl.replaceChildren();

      if (!mod) {
        stageEl.removeAttribute("data-app-theme");
        modPaneEl.removeAttribute("data-app-theme");
        modPaneEl.removeAttribute("data-app-motion");
        var emptyNotes = el("article", "card os-empty-card");
        var icoBox = el("span", "os-empty-ico");
        icoBox.appendChild(makeSvg("note", 22));
        emptyNotes.appendChild(icoBox);
        var nh = el("div", "card-head");
        nh.style.width = "100%";
        nh.appendChild(el("h3", "", "Sesli & Hızlı Notlar"));
        nh.appendChild(el("span", "tag blue", "Hazır"));
        emptyNotes.appendChild(nh);
        emptyNotes.appendChild(el("p", "prose", "Henüz bir not defteri modülü kurulmadı. Tek dokunuşla ilk notunu ekle; asistan arka planda Notlar uygulamanı kurup tüm kayıtları burada saklasın."));
        var nFoot = el("div", "card-foot");
        var nBtn = el("button", "btn-pill pri");
        nBtn.type = "button";
        nBtn.appendChild(makeSvg("plus", 16));
        nBtn.appendChild(el("span", "", "İlk Notu Ekle"));
        nBtn.addEventListener("click", createQuickNoteFlow);
        nFoot.appendChild(nBtn);
        emptyNotes.appendChild(nFoot);
        modScrollEl.appendChild(emptyNotes);
        modDockForm.dataset.modId = "";
        return;
      }

      var appTheme = mod.themeId || "aurora";
      stageEl.setAttribute("data-app-theme", appTheme);
      modPaneEl.setAttribute("data-app-theme", appTheme);
      modPaneEl.setAttribute("data-app-motion", mod.motionPreset || "calm");
      modDockForm.dataset.modId = mod.id;

      // Clean App Header + Full Title + Segmented View Switcher
      var activeViewMode = osState.viewOverride[mod.id] || mod.viewMode || "cards";
      var appHead = el("section", "os-app-head");
      var appHeadTop = el("div", "os-app-head-top");
      var headCopy = el("div", "os-app-head-copy");
      headCopy.appendChild(el("h3", "os-app-full-title", mod.title));
      if (mod.description) {
        headCopy.appendChild(el("p", "os-mod-sub", mod.description));
      }
      appHeadTop.appendChild(headCopy);
      var bgBadge = el("span", "os-backend-pill", "● Arka Plan Aktif");
      bgBadge.title = "Veritabanı ve kurallar bu modül için otomatik çalışıyor";
      appHeadTop.appendChild(bgBadge);
      appHead.appendChild(appHeadTop);

      var segView = el("div", "os-seg-view");
      segView.setAttribute("role", "tablist");
      segView.setAttribute("aria-label", "Görünüm modu");
      [["cards", "Kartlar", "grid"], ["table", "Tablo", "table"], ["board", "Pano", "columns"]].forEach(function (item) {
        var sb = el("button", "os-seg-btn");
        sb.type = "button";
        sb.setAttribute("role", "tab");
        sb.setAttribute("aria-selected", activeViewMode === item[0] ? "true" : "false");
        sb.appendChild(makeSvg(item[2], 15));
        sb.appendChild(el("span", "", item[1]));
        sb.addEventListener("click", function () {
          osState.viewOverride[mod.id] = item[0];
          segView.querySelectorAll(".os-seg-btn").forEach(function (x) {
            x.setAttribute("aria-selected", x === sb ? "true" : "false");
          });
          renderRecordsArea(mod, listEl, item[0]);
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), {
            viewMode: item[0]
          }).then(function (res) { if (res.home) state.data = res.home; }).catch(function () {});
        });
        segView.appendChild(sb);
      });
      appHead.appendChild(segView);
      modScrollEl.appendChild(appHead);

      // Single-Row Horizontal Scrollable Studio Action Strip with Crisp Icons
      var studioBar = el("div", "os-studio-bar");
      var customBtn = el("button", "os-studio-btn");
      customBtn.type = "button";
      customBtn.setAttribute("aria-label", mod.title + " temasını ve hareket efektini özelleştir");
      customBtn.appendChild(makeSvg("palette", 15));
      customBtn.appendChild(el("span", "", "Özelleştir"));
      customBtn.addEventListener("click", function () { openCustomizeAppModal(mod); });
      studioBar.appendChild(customBtn);

      var testLabel = mod.testReport?.score ? ("Test · " + mod.testReport.score) : "Test Et";
      var testBtn = el("button", "os-studio-btn" + (mod.testReport?.passed ? " is-ok" : ""));
      testBtn.type = "button";
      testBtn.setAttribute("aria-label", mod.title + " uygulamasını test et");
      testBtn.appendChild(makeSvg("checkCircle", 15));
      testBtn.appendChild(el("span", "", testLabel));
      testBtn.addEventListener("click", function () {
        testBtn.disabled = true;
        apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/test", {})
          .then(function (res) {
            if (res.home) state.data = res.home;
            renderAllSafe();
            showToast("Öz test tamamlandı: " + (res.testReport?.score || "5/5"));
            if (res.testReport?.passed && window.GitmappCelebration) {
              if (typeof window.GitmappCelebration.sparkleAt === "function") window.GitmappCelebration.sparkleAt(testBtn);
              if (typeof window.GitmappCelebration.milestoneToast === "function") {
                window.GitmappCelebration.milestoneToast("5/5 Kalite Onayı", mod.title + " tüm kontrollerden geçti");
              }
            }
          }).catch(function (err) {
            testBtn.disabled = false;
            showToast(err.message || "Test çalıştırılamadı");
          });
      });
      studioBar.appendChild(testBtn);

      var noteBtn = el("button", "os-studio-btn");
      noteBtn.type = "button";
      noteBtn.setAttribute("aria-label", mod.title + " Gitmapp sürüm notlarını aç");
      noteBtn.appendChild(makeSvg("fileText", 15));
      noteBtn.appendChild(el("span", "", "Sürüm Notu"));
      noteBtn.addEventListener("click", function () { openReleaseNotesModal(mod); });
      studioBar.appendChild(noteBtn);

      var pubBtn = el("button", "os-studio-btn" + (mod.publishedUrl ? " is-ok" : " is-pri"));
      pubBtn.type = "button";
      pubBtn.setAttribute("aria-label", mod.publishedUrl ? "Yayındaki sayfayı aç" : (mod.title + " uygulamasını yayınla"));
      pubBtn.appendChild(makeSvg(mod.publishedUrl ? "globe" : "rocket", 15));
      pubBtn.appendChild(el("span", "", mod.publishedUrl ? "Yayında ✓" : "Yayınla"));
      pubBtn.addEventListener("click", function () {
        if (mod.publishedUrl) {
          window.open(mod.publishedUrl, "_blank", "noopener");
          return;
        }
        pubBtn.disabled = true;
        apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/publish", {})
          .then(function (res) {
            if (res.home) state.data = res.home;
            renderAllSafe();
            showToast("Onay kartı hazırlandı — Asistan sekmesinden Onayla dediğinde yayınlanır.");
          }).catch(function (err) {
            pubBtn.disabled = false;
            showToast(err.message || "Yayın isteği oluşturulamadı");
          });
      });
      studioBar.appendChild(pubBtn);
      if (mod.publishedUrl) {
        var repubBtn = el("button", "os-studio-btn");
        repubBtn.type = "button";
        repubBtn.setAttribute("aria-label", mod.title + " yayındaki sayfasını güncelle");
        repubBtn.appendChild(makeSvg("refresh", 14));
        repubBtn.appendChild(el("span", "", "Güncelle"));
        repubBtn.addEventListener("click", function () {
          repubBtn.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/publish", {})
            .then(function (res) {
              if (res.home) state.data = res.home;
              renderAllSafe();
              showToast("Güncelleme onay kartı hazır — Asistan sekmesinden Onayla dediğinde aynı adreste güncellenir.");
            }).catch(function (err) {
              repubBtn.disabled = false;
              showToast(err.message || "Güncelleme isteği oluşturulamadı");
            });
        });
        studioBar.appendChild(repubBtn);
      }
      modScrollEl.appendChild(studioBar);

      // Purpose-Adaptive Health / Domain Dashboard Hero
      var domainCfg = detectModuleDomain(mod);
      var domainHero = domainCfg ? buildDomainHero(mod, domainCfg) : null;
      if (domainHero) modScrollEl.appendChild(domainHero);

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

      // KPI Strip (skip duplicate KPI strip when Health hero already summarizes)
      if (!domainHero && Array.isArray(mod.kpis) && mod.kpis.length) {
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
      var searchWrap = el("div", "os-search-wrap");
      var searchIco = el("span", "os-search-ico");
      searchIco.appendChild(makeSvg("search", 16));
      searchWrap.appendChild(searchIco);
      var searchIn = el("input", "os-search-in");
      searchIn.type = "search";
      searchIn.value = osState.modSearch;
      searchIn.placeholder = mod.title + " içinde ara…";
      searchIn.setAttribute("aria-label", mod.title + " kayıtlarında ara");
      searchIn.addEventListener("input", function () {
        osState.modSearch = searchIn.value;
        renderRecordsArea(mod, listEl, osState.viewOverride[mod.id] || mod.viewMode || "cards");
      });
      searchWrap.appendChild(searchIn);
      toolbar.appendChild(searchWrap);

      var filterValues = ["all", "acik", "tamamlandi"];
      (mod.fields || []).filter(function (f) { return f && !f.hidden; }).forEach(function (f) {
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
      var emp = el("article", "card os-empty-card");
      var icoBox = el("span", "os-empty-ico");
      icoBox.appendChild(makeSvg("inbox", 22));
      emp.appendChild(icoBox);
      emp.appendChild(el("h3", "", (mod.records || []).length ? "Eşleşen kayıt yok" : "Henüz kayıt yok"));
      emp.appendChild(el("p", "prose", "Üstten + Ekle düğmesiyle yeni kayıt oluşturabilir veya alttaki çubuktan asistana söyleyerek anında ekleyebilirsin."));
      var eFoot = el("div", "card-foot");
      var addB = el("button", "btn-pill pri");
      addB.type = "button";
      addB.appendChild(makeSvg("plus", 16));
      addB.appendChild(el("span", "", "İlk Kaydı Ekle"));
      addB.addEventListener("click", function () { openRecordModal(mod, null); });
      eFoot.appendChild(addB);
      var askEx = el("button", "btn-pill");
      askEx.type = "button";
      askEx.appendChild(makeSvg("sparkles", 15));
      askEx.appendChild(el("span", "", "Asistanla Sütun Ekle"));
      askEx.addEventListener("click", function () {
        modAskInput.value = "Modülü geliştir: öncelik alanı ekle";
        modAskInput.focus();
      });
      eFoot.appendChild(askEx);
      emp.appendChild(eFoot);
      listEl.appendChild(emp);
    }

    function patchRecordStatus(rec, nextStatus, anchorEl) {
      if (isDoneStatus(nextStatus) && anchorEl && window.GitmappCelebration && typeof window.GitmappCelebration.sparkleAt === "function") {
        window.GitmappCelebration.sparkleAt(anchorEl);
      }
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
      var dynFields = (mod.fields || []).filter(function (f) { return f && !f.hidden; }).slice(0, 4);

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
        stB.addEventListener("click", function () { patchRecordStatus(rec, done ? "acik" : "tamamlandi", stB); });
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
        var edB = el("button", "os-rec-open-btn");
        edB.type = "button";
        edB.appendChild(makeSvg("edit", 14));
        edB.appendChild(el("span", "", "Düzenle"));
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
          moveB.addEventListener("click", function () { patchRecordStatus(rec, lane.next, moveB); });
          var edB = el("button", "os-rec-open-btn");
          edB.type = "button";
          edB.appendChild(makeSvg("edit", 14));
          edB.appendChild(el("span", "", "Düzenle"));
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
          patchRecordStatus(rec, done ? "acik" : "tamamlandi", stBtn);
        });
        metaRow.appendChild(stBtn);

        if (hits.length) metaRow.appendChild(el("span", "os-breach-tag", hits[0].label || "Kural Uyarısı"));

        (mod.fields || []).filter(function (f) { return f && !f.hidden; }).forEach(function (f) {
          var v = rec.data?.[f.key];
          if (v !== undefined && v !== null && String(v).trim() !== "") {
            var chip = el("span", "os-rec-chip");
            chip.appendChild(el("span", "os-rec-chip-k", (f.label || f.key) + ":"));
            chip.appendChild(el("span", "", String(v)));
            metaRow.appendChild(chip);
          }
        });
        card.appendChild(metaRow);

        var foot = el("div", "os-rec-foot");
        var dateEl = el("span", "os-rec-date");
        if (rec.created) {
          dateEl.appendChild(makeSvg("clock", 14));
          dateEl.appendChild(el("span", "", formatRecordDate(rec.created)));
        }
        foot.appendChild(dateEl);
        var openB = el("button", "os-rec-open-btn");
        openB.type = "button";
        openB.appendChild(makeSvg("edit", 14));
        openB.appendChild(el("span", "", "Düzenle"));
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
        var ideaPane = el("div", "os-form");
        ideaPane.hidden = true;
        var customPane = el("form", "os-form");
        customPane.hidden = true;

        var tCat = el("button", "os-seg-btn", "Hazır Araç Kataloğu");
        tCat.type = "button";
        tCat.setAttribute("role", "tab");
        tCat.setAttribute("aria-selected", "true");
        var tIdea = el("button", "os-seg-btn", "✦ Fikir Fabrikası");
        tIdea.type = "button";
        tIdea.setAttribute("role", "tab");
        tIdea.setAttribute("aria-selected", "false");
        var tCus = el("button", "os-seg-btn", "Özel Modül");
        tCus.type = "button";
        tCus.setAttribute("role", "tab");
        tCus.setAttribute("aria-selected", "false");

        var ideasLoadedOnce = false;
        function switchTab(next) {
          mode = next;
          catPane.hidden = mode !== "catalog";
          ideaPane.hidden = mode !== "ideas";
          customPane.hidden = mode !== "custom";
          tCat.setAttribute("aria-selected", mode === "catalog" ? "true" : "false");
          tIdea.setAttribute("aria-selected", mode === "ideas" ? "true" : "false");
          tCus.setAttribute("aria-selected", mode === "custom" ? "true" : "false");
          if (mode === "ideas" && !ideasLoadedOnce) {
            ideasLoadedOnce = true;
            loadIdeasModal("", "");
          }
        }
        tCat.addEventListener("click", function () { switchTab("catalog"); });
        tIdea.addEventListener("click", function () { switchTab("ideas"); });
        tCus.addEventListener("click", function () { switchTab("custom"); });
        seg.appendChild(tCat);
        seg.appendChild(tIdea);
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

        // Tab 2: Fikir Fabrikası (Tek cümle -> çalışan modül)
        var ideaMood = "";
        var ideaSphereRow = el("div", "os-preset-row");
        [
          { id: "is", label: "İş & Meslek" },
          { id: "hayat", label: "Günlük Hayat" },
          { id: "fikir", label: "Gelir & Yan Proje" },
          { id: "surpriz", label: "Sürpriz Öner" }
        ].forEach(function (sp) {
          var sb = el("button", "os-preset-btn", sp.label);
          sb.type = "button";
          sb.addEventListener("click", function () {
            ideaMood = ideaMood === sp.id ? "" : sp.id;
            ideaSphereRow.querySelectorAll(".os-preset-btn").forEach(function (x) {
              x.classList.toggle("on", x === sb && ideaMood === sp.id);
            });
            loadIdeasModal(ideaIn.value, ideaMood || sp.id);
          });
          ideaSphereRow.appendChild(sb);
        });
        ideaPane.appendChild(ideaSphereRow);

        var ideaForm = el("div", "os-field");
        var ideaIn = el("input", "os-search-in");
        ideaIn.type = "text";
        ideaIn.placeholder = "Örn. Küçük bir pastane işletiyorum / Müşterilerimi unutuyorum";
        ideaIn.setAttribute("aria-label", "Yaptığın işi veya ilgilendiğin konuyu tek cümleyle yaz");
        ideaForm.appendChild(ideaIn);
        var ideaGoBtn = el("button", "btn-pill pri", "Fikir Üret");
        ideaGoBtn.type = "button";
        ideaGoBtn.addEventListener("click", function () { loadIdeasModal(ideaIn.value, ideaMood); });
        ideaForm.appendChild(ideaGoBtn);
        ideaPane.appendChild(ideaForm);

        var ideaUnderstoodBox = el("p", "os-mod-sub", "Ne kuracağını bilmiyorsan alan seç veya yaptığın işi tek cümleyle yaz.");
        ideaPane.appendChild(ideaUnderstoodBox);
        var ideaStepperBox = el("div", "");
        ideaPane.appendChild(ideaStepperBox);
        var ideaResultsList = el("div", "os-idea-modal-list");
        ideaPane.appendChild(ideaResultsList);

        function deliverIdeaModal(ideaOrList) {
          if (window.__gmMobileApi && typeof window.__gmMobileApi.deliverIdeaFromMobile === "function") {
            closeModal();
            window.__gmMobileApi.deliverIdeaFromMobile(ideaOrList, ideaIn.value);
            return;
          }
          var stepper = window.GitmappCelebration && typeof window.GitmappCelebration.createBuildStepper === "function"
            ? window.GitmappCelebration.createBuildStepper(ideaStepperBox, [
                "İhtiyacını anladım ve öğrendim",
                "Veritabanı ve arka plan servisi kuruluyor",
                "Örnek kayıtlar ve kurallar ekleniyor",
                "5/5 otomatik test yapılıyor"
              ], "Modül hazırlanıyor")
            : null;
          var bodyObj = Array.isArray(ideaOrList)
            ? { ideas: ideaOrList, sentence: ideaIn.value, suite: true }
            : { idea: ideaOrList, sentence: ideaIn.value };
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/deliver", bodyObj)
            .then(function (res) {
              if (stepper) stepper.complete();
              if (res.home) state.data = res.home;
              closeModal();
              if (res.module?.id) highlightNewModuleIcon(res.module.id, res.module.title);
              else renderAllSafe();
              if (res.celebration && window.GitmappCelebration && typeof window.GitmappCelebration.celebrate === "function") {
                window.GitmappCelebration.celebrate({
                  ...res.celebration,
                  onPrimary: function () { if (res.module?.id) openApp("mod:" + res.module.id); }
                });
              }
            }).catch(function (err) {
              showToast(err.message || "Kurulamadı.");
            });
        }

        function loadIdeasModal(sent, moodVal) {
          ideaGoBtn.disabled = true;
          ideaResultsList.replaceChildren(el("p", "os-mod-sub", "Fikirler hazırlanıyor…"));
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/ideas", {
            sentence: sent || "",
            mood: moodVal || ""
          }).then(function (res) {
            ideaGoBtn.disabled = false;
            if (res.home) state.data = res.home;
            ideaUnderstoodBox.textContent = res.understood || "Hazır modüller:";
            ideaResultsList.replaceChildren();
            var list = Array.isArray(res.ideas) ? res.ideas : [];
            list.forEach(function (idea) {
              var card = el("article", "os-idea-modal-card");
              var head = el("div", "os-idea-modal-head");
              head.appendChild(el("strong", "", idea.title));
              head.appendChild(el("span", "os-backend-pill", "● Arka Plan Hazır"));
              card.appendChild(head);
              card.appendChild(el("p", "", idea.tagline || ""));
              var row = el("div", "os-dialog-actions");
              var goB = el("button", "btn-pill pri", "Hemen Kur & Başlat");
              goB.type = "button";
              goB.addEventListener("click", function () { deliverIdeaModal(idea); });
              row.appendChild(goB);
              card.appendChild(row);
              ideaResultsList.appendChild(card);
            });
            if (list.length >= 2) {
              var packB = el("button", "btn-pill", "Tek Dokunuşta Tam Paketi Kur (" + Math.min(3, list.length) + " Modül)");
              packB.type = "button";
              packB.addEventListener("click", function () { deliverIdeaModal(list.slice(0, 3)); });
              ideaResultsList.appendChild(packB);
            }
          }).catch(function (err) {
            ideaGoBtn.disabled = false;
            ideaResultsList.replaceChildren(el("p", "os-mod-sub", err.message || "Fikirler yüklenemedi."));
          });
        }
        bodyEl.appendChild(ideaPane);

        // Tab 3: Özel Modül Formu (Hazır Mobil Tarifler dahil)
        var recipes = [
          { label: "Sağlık & Su / Vital", val: "Günlük Su ve Sağlık Takibi", desc: "Halka grafik & hızlı kayıt", grad: "linear-gradient(135deg,#FF2D55,#34C759)" },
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
        iTitle.setAttribute("enterkeyhint", "next");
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
        (mod.fields || []).filter(function (f) { return f && !f.hidden; }).forEach(function (f, idx) {
          if (f.type === "currency") hasCurrencyField = true;
          var keyLow = String(f.key || "").toLocaleLowerCase("tr").trim();
          var lblLow = String(f.label || "").toLocaleLowerCase("tr").trim();
          var isDupStatus = (keyLow === "durum" || keyLow === "status" || lblLow === "durum") && f.type === "status";
          if (isDupStatus) {
            var curStage = rec?.data?.[f.key];
            if (Array.isArray(f.options) && f.options.length) {
              var wrapStage = el("div", "os-field");
              var stageId = "osRecField_" + idx;
              var stageLbl = el("label", "", "İşlem Aşaması");
              stageLbl.setAttribute("for", stageId);
              var stageSel = el("select");
              stageSel.id = stageId;
              var emptyStage = el("option", "", "Seçin…");
              emptyStage.value = "";
              stageSel.appendChild(emptyStage);
              f.options.forEach(function (op) {
                var o = el("option", "", op);
                o.value = op;
                if (String(curStage || "") === op) o.selected = true;
                stageSel.appendChild(o);
              });
              fieldInputs[f.key] = { def: f, ctrl: stageSel };
              wrapStage.appendChild(stageLbl);
              wrapStage.appendChild(stageSel);
              form.appendChild(wrapStage);
            }
            return;
          }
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
            if (f.type === "currency" || f.type === "number") {
              ctrl.step = "any";
              ctrl.setAttribute("inputmode", "decimal");
            }
            if (keyLow.indexOf("tel") >= 0 || lblLow.indexOf("telefon") >= 0) {
              ctrl.type = "tel";
              ctrl.setAttribute("inputmode", "tel");
              ctrl.setAttribute("autocomplete", "tel");
            }
            ctrl.setAttribute("enterkeyhint", "next");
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
          amtIn.setAttribute("inputmode", "decimal");
          amtIn.setAttribute("enterkeyhint", "done");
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

    function openCustomizeAppModal(mod) {
      openModal("Uygulamayı Özelleştir", function (bodyEl) {
        var thList = Array.isArray(B.assistantThemes) && B.assistantThemes.length ? B.assistantThemes : [
          { id: "aurora", name: "Aurora", bg: "#0f172a", accent: "#6366f1", accent2: "#0ea5e9" },
          { id: "editorial", name: "Editoryal", bg: "#faf8f5", accent: "#b45309", accent2: "#0f766e" },
          { id: "emerald", name: "Zümrüt", bg: "#071a14", accent: "#10b981", accent2: "#06b6d4" },
          { id: "coral", name: "Mercan", bg: "#fff8f6", accent: "#e11d48", accent2: "#f97316" },
          { id: "obsidian", name: "Gece Siyahı", bg: "#09090b", accent: "#8b5cf6", accent2: "#3b82f6" },
          { id: "minimal", name: "Sade Beyaz", bg: "#f8fafc", accent: "#0f766e", accent2: "#2563eb" },
          { id: "sunset", name: "Gün Batımı", bg: "#1c1118", accent: "#f59e0b", accent2: "#ec4899" }
        ];
        var moList = Array.isArray(B.motionPresets) && B.motionPresets.length ? B.motionPresets : [
          { id: "calm", name: "Sakin Akış", desc: "Yumuşak geçişler" },
          { id: "spring", name: "Yaylı Kartlar", desc: "Esnek yay tepkisi" },
          { id: "float", name: "Hafif Süzülme", desc: "Nefes alan yükseliş" },
          { id: "glass", name: "Işık Parıltısı", desc: "İnce yüzey parıltısı" },
          { id: "pulse", name: "Canlı Ritim", desc: "Vurgulara hafif nabız" }
        ];
        var selTitle = mod.title || "";
        var selDesc = mod.description || "";
        var selIcon = mod.icon || "grid";
        var selColor = mod.color || "#2563eb";
        var selTheme = mod.themeId || "aurora";
        var selMotion = mod.motionPreset || "calm";
        var selView = osState.viewOverride[mod.id] || mod.viewMode || "cards";
        var draftFields = (Array.isArray(mod.fields) ? mod.fields : []).map(function (f) {
          return {
            key: f.key,
            label: f.label || f.key,
            type: ["text", "number", "currency", "status", "date"].indexOf(f.type) >= 0 ? f.type : "text",
            options: Array.isArray(f.options) ? f.options.slice() : [],
            hidden: f.hidden === true,
          };
        });
        var rawKpis = Array.isArray(mod.kpiDefs) && mod.kpiDefs.length
          ? mod.kpiDefs
          : (Array.isArray(mod.kpis) && mod.kpis.length
              ? mod.kpis.map(function (k) { return { label: k.label || "Ölçüm", op: /tutar|hacim|toplam/i.test(k.label || "") && String(k.value || "").indexOf("₺") >= 0 ? "sum" : /a[çc][ıi]k/i.test(k.label || "") ? "open" : "count" }; })
              : [{ label: "Toplam Kayıt", op: "count" }, { label: "Açık İşlem", op: "open" }]);
        var draftKpis = rawKpis.slice(0, 4).map(function (k) {
          return { label: k.label || "Ölçüm", op: ["count", "open", "sum"].indexOf(k.op) >= 0 ? k.op : "count" };
        });

        var wrap = el("div", "os-form");

        // 3-Tab Bar (Görünüm / Alanlar / Özetler)
        var tabBar = el("div", "os-cust-tabs");
        tabBar.setAttribute("role", "tablist");
        tabBar.setAttribute("aria-label", "Özelleştirme bölümleri");
        var paneLook = el("div", "os-cust-pane");
        var paneFields = el("div", "os-cust-pane");
        var paneKpis = el("div", "os-cust-pane");
        paneFields.hidden = true;
        paneKpis.hidden = true;

        var tabDefs = [
          ["look", "Görünüm", paneLook],
          ["fields", "Alanlar (" + draftFields.length + ")", paneFields],
          ["kpis", "Özetler (" + draftKpis.length + ")", paneKpis],
        ];
        var tabBtns = {};
        function switchCustTab(id) {
          tabDefs.forEach(function (td) {
            var active = td[0] === id;
            td[2].hidden = !active;
            if (tabBtns[td[0]]) {
              tabBtns[td[0]].classList.toggle("pri", active);
              tabBtns[td[0]].setAttribute("aria-selected", active ? "true" : "false");
            }
          });
        }
        tabDefs.forEach(function (td) {
          var tb = el("button", "btn-pill" + (td[0] === "look" ? " pri" : ""), td[1]);
          tb.type = "button";
          tb.setAttribute("role", "tab");
          tb.setAttribute("aria-selected", td[0] === "look" ? "true" : "false");
          tb.addEventListener("click", function () { switchCustTab(td[0]); });
          tabBtns[td[0]] = tb;
          tabBar.appendChild(tb);
        });
        wrap.appendChild(tabBar);

        // --- TAB 1: GÖRÜNÜM ---
        var fTitle = el("div", "os-field");
        var lTitle = el("label", "", "Uygulama Adı");
        lTitle.setAttribute("for", "osCustTitleIn");
        var iTitle = el("input");
        iTitle.id = "osCustTitleIn";
        iTitle.maxLength = 90;
        iTitle.value = selTitle;
        iTitle.addEventListener("input", function () { selTitle = iTitle.value; });
        fTitle.appendChild(lTitle);
        fTitle.appendChild(iTitle);
        paneLook.appendChild(fTitle);

        var fDesc = el("div", "os-field");
        var lDesc = el("label", "", "Kısa Açıklama");
        lDesc.setAttribute("for", "osCustDescIn");
        var iDesc = el("input");
        iDesc.id = "osCustDescIn";
        iDesc.maxLength = 240;
        iDesc.value = selDesc;
        iDesc.placeholder = "Bu uygulama neyi takip eder?";
        iDesc.addEventListener("input", function () { selDesc = iDesc.value; });
        fDesc.appendChild(lDesc);
        fDesc.appendChild(iDesc);
        paneLook.appendChild(fDesc);

        var fTheme = el("div", "os-field");
        fTheme.appendChild(el("label", "", "Uygulama Teması"));
        var thGrid = el("div", "os-theme-grid");
        var thBtns = [];
        thList.forEach(function (th) {
          var b = el("button", "os-theme-card");
          b.type = "button";
          b.setAttribute("aria-pressed", th.id === selTheme ? "true" : "false");
          b.setAttribute("aria-label", th.name + " temasını seç");
          var sw = el("span", "os-theme-swatches");
          [th.bg, th.accent, th.accent2].forEach(function (hex) {
            if (!hex) return;
            var d = el("span", "os-theme-swatch");
            d.style.background = hex;
            sw.appendChild(d);
          });
          b.appendChild(sw);
          b.appendChild(el("strong", "", th.name));
          b.addEventListener("click", function () {
            selTheme = th.id;
            thBtns.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
            stageEl.setAttribute("data-app-theme", selTheme);
            modPaneEl.setAttribute("data-app-theme", selTheme);
            modalEl.setAttribute("data-app-theme", selTheme);
          });
          thBtns.push(b);
          thGrid.appendChild(b);
        });
        fTheme.appendChild(thGrid);
        paneLook.appendChild(fTheme);

        var fMotion = el("div", "os-field");
        fMotion.appendChild(el("label", "", "Hareket Efekti"));
        var moRow = el("div", "os-studio-bar is-wrap");
        var moBtns = [];
        moList.forEach(function (mp) {
          var mb = el("button", "btn-pill" + (mp.id === selMotion ? " pri" : ""), mp.name);
          mb.type = "button";
          mb.setAttribute("aria-pressed", mp.id === selMotion ? "true" : "false");
          mb.addEventListener("click", function () {
            selMotion = mp.id;
            moBtns.forEach(function (x) {
              var on = x === mb;
              x.classList.toggle("pri", on);
              x.setAttribute("aria-pressed", on ? "true" : "false");
            });
            modPaneEl.setAttribute("data-app-motion", selMotion);
          });
          moBtns.push(mb);
          moRow.appendChild(mb);
        });
        fMotion.appendChild(moRow);
        paneLook.appendChild(fMotion);

        var fView = el("div", "os-field");
        fView.appendChild(el("label", "", "Görünüm Düzeni"));
        var vwRow = el("div", "os-studio-bar is-wrap");
        var vwBtns = [];
        [["cards", "Kartlar"], ["table", "Tablo"], ["board", "Pano"]].forEach(function (pair) {
          var vb = el("button", "btn-pill" + (pair[0] === selView ? " pri" : ""), pair[1]);
          vb.type = "button";
          vb.setAttribute("aria-pressed", pair[0] === selView ? "true" : "false");
          vb.addEventListener("click", function () {
            selView = pair[0];
            vwBtns.forEach(function (x) {
              var on = x === vb;
              x.classList.toggle("pri", on);
              x.setAttribute("aria-pressed", on ? "true" : "false");
            });
          });
          vwBtns.push(vb);
          vwRow.appendChild(vb);
        });
        fView.appendChild(vwRow);
        paneLook.appendChild(fView);

        var fIcon = el("div", "os-field");
        fIcon.appendChild(el("label", "", "Simge & Vurgu Rengi"));
        var icoRow = el("div", "os-studio-bar is-wrap");
        var icoBtns = [];
        PICKABLE_ICONS.slice(0, 14).forEach(function (ik) {
          var ib = el("button", "os-cust-ico-btn" + (ik === selIcon ? " is-active" : ""));
          ib.type = "button";
          ib.setAttribute("aria-label", ik + " simgesini seç");
          ib.setAttribute("aria-pressed", ik === selIcon ? "true" : "false");
          ib.appendChild(makeSvg(ik, 16));
          ib.addEventListener("click", function () {
            selIcon = ik;
            icoBtns.forEach(function (x) {
              var on = x === ib;
              x.classList.toggle("is-active", on);
              x.setAttribute("aria-pressed", on ? "true" : "false");
            });
          });
          icoBtns.push(ib);
          icoRow.appendChild(ib);
        });
        fIcon.appendChild(icoRow);
        var colRow = el("div", "os-cust-colors");
        var colBtns = [];
        OS_COLORS.forEach(function (hex) {
          var cb = el("button", "os-cust-col-btn" + (hex.toLowerCase() === String(selColor).toLowerCase() ? " is-active" : ""));
          cb.type = "button";
          cb.style.background = hex;
          cb.setAttribute("aria-label", hex + " rengini seç");
          cb.setAttribute("aria-pressed", hex.toLowerCase() === String(selColor).toLowerCase() ? "true" : "false");
          cb.addEventListener("click", function () {
            selColor = hex;
            colBtns.forEach(function (x) {
              var on = x === cb;
              x.classList.toggle("is-active", on);
              x.setAttribute("aria-pressed", on ? "true" : "false");
            });
          });
          colBtns.push(cb);
          colRow.appendChild(cb);
        });
        fIcon.appendChild(colRow);
        paneLook.appendChild(fIcon);
        wrap.appendChild(paneLook);

        // --- TAB 2: ALANLAR (VERİ KAYIPSIZ ŞEMA EDİTÖRÜ) ---
        var fieldsListEl = el("div", "os-cust-list");
        function slugKey(raw) {
          return String(raw || "")
            .toLocaleLowerCase("tr")
            .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
            .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || ("alan_" + (draftFields.length + 1));
        }
        function renderFieldsEditor() {
          if (tabBtns.fields) tabBtns.fields.textContent = "Alanlar (" + draftFields.length + ")";
          fieldsListEl.replaceChildren();
          if (!draftFields.length) {
            fieldsListEl.appendChild(el("p", "prose", "Henüz özel alan yok. Aşağıdan ilk alanı ekle."));
            return;
          }
          draftFields.forEach(function (f, idx) {
            var row = el("div", "os-cust-row" + (f.hidden ? " is-hidden" : ""));
            var main = el("div", "os-cust-row-main");
            var lIn = el("input");
            lIn.type = "text";
            lIn.maxLength = 50;
            lIn.value = f.label;
            lIn.setAttribute("aria-label", (idx + 1) + ". alan etiketi");
            lIn.addEventListener("input", function () { f.label = lIn.value; });
            var tSel = el("select");
            tSel.setAttribute("aria-label", (idx + 1) + ". alan türü");
            [["text", "Metin"], ["number", "Sayı"], ["currency", "Tutar (₺)"], ["status", "Durum"], ["date", "Tarih"]].forEach(function (pair) {
              var o = el("option", "", pair[1]);
              o.value = pair[0];
              if (f.type === pair[0]) o.selected = true;
              tSel.appendChild(o);
            });
            main.appendChild(lIn);
            main.appendChild(tSel);
            row.appendChild(main);

            var optWrap = el("div", "os-cust-opt");
            optWrap.hidden = f.type !== "status";
            var optIn = el("input");
            optIn.type = "text";
            optIn.placeholder = "Seçenekler (virgülle): Yeni, Teklif, Kazanıldı";
            optIn.setAttribute("aria-label", (f.label || f.key) + " durum seçenekleri");
            optIn.value = Array.isArray(f.options) ? f.options.join(", ") : "";
            optIn.addEventListener("input", function () {
              f.options = optIn.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 8);
            });
            optWrap.appendChild(optIn);
            row.appendChild(optWrap);

            tSel.addEventListener("change", function () {
              f.type = tSel.value;
              optWrap.hidden = f.type !== "status";
              if (f.type === "status" && (!f.options || !f.options.length)) {
                f.options = ["Açık", "Tamamlandı"];
                optIn.value = f.options.join(", ");
              }
            });

            var ctrls = el("div", "os-cust-row-acts");
            if (f.hidden) ctrls.appendChild(el("span", "tag warm", "Gizli"));
            var upB = el("button", "os-nav-btn", "↑");
            upB.type = "button";
            upB.disabled = idx === 0;
            upB.setAttribute("aria-label", (f.label || f.key) + " alanını yukarı taşı");
            upB.addEventListener("click", function () {
              var tmp = draftFields[idx - 1];
              draftFields[idx - 1] = draftFields[idx];
              draftFields[idx] = tmp;
              renderFieldsEditor();
            });
            var dnB = el("button", "os-nav-btn", "↓");
            dnB.type = "button";
            dnB.disabled = idx === draftFields.length - 1;
            dnB.setAttribute("aria-label", (f.label || f.key) + " alanını aşağı taşı");
            dnB.addEventListener("click", function () {
              var tmp = draftFields[idx + 1];
              draftFields[idx + 1] = draftFields[idx];
              draftFields[idx] = tmp;
              renderFieldsEditor();
            });
            var hidB = el("button", "os-nav-btn", f.hidden ? "Göster" : "Gizle");
            hidB.type = "button";
            hidB.setAttribute("aria-label", (f.label || f.key) + (f.hidden ? " alanını göster" : " alanını gizle"));
            hidB.addEventListener("click", function () {
              f.hidden = !f.hidden;
              renderFieldsEditor();
            });
            ctrls.appendChild(upB);
            ctrls.appendChild(dnB);
            ctrls.appendChild(hidB);
            row.appendChild(ctrls);
            fieldsListEl.appendChild(row);
          });
        }
        paneFields.appendChild(el("p", "prose", "Geçmiş kayıtlar silinmez; bir alanı gizlediğinde verisi arka planda korunur."));
        paneFields.appendChild(fieldsListEl);

        var addFieldBox = el("div", "os-cust-add");
        var nfLbl = el("input");
        nfLbl.type = "text";
        nfLbl.maxLength = 50;
        nfLbl.placeholder = "Yeni alan adı (örn. Öncelik, Vade)";
        nfLbl.setAttribute("aria-label", "Yeni alan adı");
        var nfType = el("select");
        nfType.setAttribute("aria-label", "Yeni alan türü");
        [["text", "Metin"], ["number", "Sayı"], ["currency", "Tutar (₺)"], ["status", "Durum"], ["date", "Tarih"]].forEach(function (pair) {
          var o = el("option", "", pair[1]);
          o.value = pair[0];
          nfType.appendChild(o);
        });
        var nfBtn = el("button", "btn-pill pri", "+ Alan Ekle");
        nfBtn.type = "button";
        nfBtn.addEventListener("click", function () {
          var lbl = nfLbl.value.trim();
          if (lbl.length < 2) { showToast("Alan adı en az 2 karakter olmalı."); return; }
          if (draftFields.length >= 16) { showToast("En fazla 16 alan tanımlanabilir."); return; }
          var key = slugKey(lbl);
          if (draftFields.some(function (x) { return x.key === key; })) key = key + "_" + (draftFields.length + 1);
          var entry = { key: key, label: lbl, type: nfType.value, hidden: false };
          if (entry.type === "status") entry.options = ["Açık", "İşlemde", "Tamamlandı"];
          draftFields.push(entry);
          nfLbl.value = "";
          renderFieldsEditor();
        });
        addFieldBox.appendChild(nfLbl);
        addFieldBox.appendChild(nfType);
        addFieldBox.appendChild(nfBtn);
        paneFields.appendChild(addFieldBox);
        renderFieldsEditor();
        wrap.appendChild(paneFields);

        // --- TAB 3: ÖZETLER (KPI) ---
        var kpisListEl = el("div", "os-cust-list");
        function renderKpisEditor() {
          if (tabBtns.kpis) tabBtns.kpis.textContent = "Özetler (" + draftKpis.length + ")";
          kpisListEl.replaceChildren();
          draftKpis.forEach(function (k, idx) {
            var row = el("div", "os-cust-row");
            var main = el("div", "os-cust-row-main");
            var kIn = el("input");
            kIn.type = "text";
            kIn.maxLength = 40;
            kIn.value = k.label;
            kIn.setAttribute("aria-label", (idx + 1) + ". özet gösterge başlığı");
            kIn.addEventListener("input", function () { k.label = kIn.value; });
            var opSel = el("select");
            opSel.setAttribute("aria-label", (idx + 1) + ". özet hesaplama türü");
            [["count", "Toplam Kayıt"], ["open", "Açık İşlem"], ["sum", "Toplam Tutar (₺)"]].forEach(function (pair) {
              var o = el("option", "", pair[1]);
              o.value = pair[0];
              if (k.op === pair[0]) o.selected = true;
              opSel.appendChild(o);
            });
            opSel.addEventListener("change", function () { k.op = opSel.value; });
            main.appendChild(kIn);
            main.appendChild(opSel);
            row.appendChild(main);
            if (draftKpis.length > 1) {
              var rmB = el("button", "os-nav-btn", "Kaldır");
              rmB.type = "button";
              rmB.setAttribute("aria-label", (k.label || "Özet") + " göstergesini kaldır");
              rmB.addEventListener("click", function () {
                draftKpis.splice(idx, 1);
                renderKpisEditor();
              });
              row.appendChild(rmB);
            }
            kpisListEl.appendChild(row);
          });
        }
        paneKpis.appendChild(el("p", "prose", "Uygulama üstünde en fazla 4 özet gösterge kartı gösterebilirsin."));
        paneKpis.appendChild(kpisListEl);
        var addKpiB = el("button", "btn-pill", "+ Özet Gösterge Ekle");
        addKpiB.type = "button";
        addKpiB.addEventListener("click", function () {
          if (draftKpis.length >= 4) { showToast("En fazla 4 özet gösterge eklenebilir."); return; }
          draftKpis.push({ label: draftKpis.some(function (x) { return x.op === "sum"; }) ? "Yeni Sayım" : "Toplam Tutar", op: draftKpis.some(function (x) { return x.op === "sum"; }) ? "count" : "sum" });
          renderKpisEditor();
        });
        paneKpis.appendChild(addKpiB);
        renderKpisEditor();
        wrap.appendChild(paneKpis);

        var acts = el("div", "os-dialog-actions");
        var saved = false;
        modalEl.addEventListener("close", function () {
          if (!saved) {
            var prevTheme = mod.themeId || "aurora";
            stageEl.setAttribute("data-app-theme", prevTheme);
            modPaneEl.setAttribute("data-app-theme", prevTheme);
            modPaneEl.setAttribute("data-app-motion", mod.motionPreset || "calm");
          }
        }, { once: true });
        var saveBtn = el("button", "btn-pill pri", "Kaydet ve Uygula");
        saveBtn.type = "button";
        saveBtn.addEventListener("click", function () {
          var cleanTitle = selTitle.trim();
          if (cleanTitle.length < 2) {
            showToast("Uygulama adı en az 2 karakter olmalı.");
            switchCustTab("look");
            return;
          }
          saveBtn.disabled = true;
          osState.viewOverride[mod.id] = selView;
          apiReq("PATCH", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id), {
            title: cleanTitle,
            description: selDesc.trim(),
            icon: selIcon,
            color: selColor,
            themeId: selTheme,
            motionPreset: selMotion,
            viewMode: selView,
            fields: draftFields,
            kpis: draftKpis
          }).then(function (res) {
            saved = true;
            if (res.home) state.data = res.home;
            closeModal();
            renderAllSafe();
            showToast("Uygulama ayarları, alanlar ve özetler kaydedildi");
          }).catch(function (err) {
            saveBtn.disabled = false;
            showToast(err.message || "Ayarlar kaydedilemedi");
          });
        });
        acts.appendChild(saveBtn);

        var cancelBtn = el("button", "btn-pill", "Vazgeç");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", function () {
          closeModal();
        });
        acts.appendChild(cancelBtn);
        wrap.appendChild(acts);
        bodyEl.appendChild(wrap);
      });
    }

    function openReleaseNotesModal(mod) {
      openModal("Gitmapp Sürüm Notları", function (bodyEl) {
        var wrap = el("div", "os-form");
        if (mod.testReport) {
          var trCard = el("div", "act-item");
          var left = el("div");
          left.appendChild(el("b", "", "Öz Test Sonucu: " + (mod.testReport.score || "5/5")));
          left.appendChild(el("small", "", mod.testReport.testedAt ? ("Son kontrol: " + mod.testReport.testedAt) : "Tüm kontroller hazır"));
          trCard.appendChild(left);
          trCard.appendChild(el("span", "tag " + (mod.testReport.passed ? "green" : "warm"), mod.testReport.passed ? "Geçti ✓" : "İncele"));
          wrap.appendChild(trCard);

          (mod.testReport.checks || []).forEach(function (c) {
            var row = el("div", "act-item");
            var rL = el("div");
            rL.appendChild(el("b", "", c.label));
            if (c.detail) rL.appendChild(el("small", "", c.detail));
            row.appendChild(rL);
            row.appendChild(el("span", "tag " + (c.ok ? "green" : "warm"), c.ok ? "✓" : "!"));
            wrap.appendChild(row);
          });
        }

        var notes = Array.isArray(mod.releaseNotes) ? mod.releaseNotes : [];
        if (!notes.length) {
          wrap.appendChild(el("p", "prose", "Henüz tarihli sürüm notu yok. Aşağıdan 'Şimdi Test Et' dediğinde ilk Gitmapp Sürüm Notun oluşturulur."));
        } else {
          notes.slice(0, 6).forEach(function (rn) {
            var item = el("div", "act-item");
            var info = el("div");
            info.appendChild(el("b", "", (rn.label || ("Gitmapp Sürüm Notu " + (rn.version || ""))) + " · " + (rn.date || "")));
            info.appendChild(el("small", "", rn.summary || ""));
            if (Array.isArray(rn.highlights) && rn.highlights.length) {
              info.appendChild(el("small", "", rn.highlights.join(" • ")));
            }
            item.appendChild(info);
            item.appendChild(el("span", "tag blue", rn.testScore || "5/5"));
            wrap.appendChild(item);
          });
        }

        var acts = el("div", "os-dialog-actions");
        var retestB = el("button", "btn-pill", "Şimdi Test Et");
        retestB.type = "button";
        retestB.addEventListener("click", function () {
          retestB.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/test", {})
            .then(function (res) {
              if (res.home) state.data = res.home;
              var updatedMod = modulesList().find(function (m) { return m.id === mod.id; }) || mod;
              closeModal();
              renderAllSafe();
              openReleaseNotesModal(updatedMod);
              if (res?.testReport?.passed && window.GitmappCelebration) {
                if (typeof window.GitmappCelebration.sparkleAt === "function") {
                  window.GitmappCelebration.sparkleAt(document.getElementById("osModal") || retestB);
                }
                if (typeof window.GitmappCelebration.milestoneToast === "function") {
                  window.GitmappCelebration.milestoneToast("5/5 Kalite Onayı", (updatedMod.title || mod.title) + " tüm kontrollerden geçti");
                }
              }
            }).catch(function (err) {
              retestB.disabled = false;
              showToast(err.message || "Test başarısız");
            });
        });
        acts.appendChild(retestB);

        var pubB = el("button", "btn-pill pri", mod.publishedUrl ? "Canlı Sayfayı Aç ↗" : "Yayın İsteği Oluştur");
        pubB.type = "button";
        pubB.addEventListener("click", function () {
          if (mod.publishedUrl) {
            window.open(mod.publishedUrl, "_blank", "noopener");
            return;
          }
          pubB.disabled = true;
          apiReq("POST", "/api/dot-factory/mobile/" + encodeURIComponent(B.agentId) + "/modules/" + encodeURIComponent(mod.id) + "/publish", {})
            .then(function (res) {
              if (res.home) state.data = res.home;
              closeModal();
              renderAllSafe();
              showToast("Yayın onay kartı hazır — Asistan sekmesinden onaylayabilirsin");
            }).catch(function (err) {
              pubB.disabled = false;
              showToast(err.message || "Yayın isteği gönderilemedi");
            });
        });
        acts.appendChild(pubB);

        var closeB = el("button", "btn-pill", "Kapat");
        closeB.type = "button";
        closeB.addEventListener("click", closeModal);
        acts.appendChild(closeB);
        wrap.appendChild(acts);
        bodyEl.appendChild(wrap);
      });
    }

    // ==================== Swipeable Wallpaper & Platform Picker Modal ====================
    function openWallpaperModal() {
      var list = (Array.isArray(ctx.wallpapers) && ctx.wallpapers.length)
        ? ctx.wallpapers
        : (Array.isArray(B.wallpapers) && B.wallpapers.length ? B.wallpapers : []);
      var cur = typeof ctx.getAppearanceState === "function"
        ? ctx.getAppearanceState()
        : { wallpaper: state.localWallpaper || "gece-turuncu", platformStyle: state.localPlatform || "apple", theme: state.localTheme || "dark" };
      var chosenWp = cur.wallpaper || (list[0] && list[0].id) || "gece-turuncu";
      var chosenPlat = cur.platformStyle === "android" ? "android" : "apple";
      var chosenTheme = cur.theme === "light" ? "light" : "dark";

      openModal("Duvar Kağıdı & Stil", function (bodyEl) {
        var stack = el("div", "os-wp-modal-stack");

        // 1. Apple iOS vs Android Material 3 toggle
        var platWrap = el("div", "os-field");
        platWrap.appendChild(el("label", "", "Telefon Görünüm Tarzı"));
        var platSeg = el("div", "os-platform-seg");
        platSeg.setAttribute("role", "group");
        platSeg.setAttribute("aria-label", "Platform tasarım tarzı");
        [["apple", "Apple iOS"], ["android", "Android Material 3"]].forEach(function (pair) {
          var b = el("button", "os-platform-btn", pair[1]);
          b.type = "button";
          b.setAttribute("aria-pressed", chosenPlat === pair[0] ? "true" : "false");
          b.addEventListener("click", function () {
            hapticTap(6);
            chosenPlat = pair[0];
            if (typeof ctx.applyPlatformStyle === "function") ctx.applyPlatformStyle(chosenPlat, true);
            platSeg.querySelectorAll(".os-platform-btn").forEach(function (x) {
              x.setAttribute("aria-pressed", x === b ? "true" : "false");
            });
            showToast(pair[1] + " tarzı etkin");
          });
          platSeg.appendChild(b);
        });
        platWrap.appendChild(platSeg);
        stack.appendChild(platWrap);

        // 2. Dark / Light surface toggle
        var thWrap = el("div", "os-field");
        thWrap.appendChild(el("label", "", "Yüzey Aydınlığı"));
        var thSeg = el("div", "os-platform-seg");
        thSeg.setAttribute("role", "group");
        thSeg.setAttribute("aria-label", "Gece veya gündüz görünümü");
        [["dark", "Gece (Koyu)"], ["light", "Gündüz (Aydınlık)"]].forEach(function (pair) {
          var b = el("button", "os-platform-btn", pair[1]);
          b.type = "button";
          b.setAttribute("aria-pressed", chosenTheme === pair[0] ? "true" : "false");
          b.addEventListener("click", function () {
            hapticTap(6);
            chosenTheme = pair[0];
            if (typeof ctx.applyTheme === "function") ctx.applyTheme(chosenTheme, true);
            thSeg.querySelectorAll(".os-platform-btn").forEach(function (x) {
              x.setAttribute("aria-pressed", x === b ? "true" : "false");
            });
            syncPreviewCardsTheme();
          });
          thSeg.appendChild(b);
        });
        thWrap.appendChild(thSeg);
        stack.appendChild(thWrap);

        // 3. Swipeable Wallpaper Carousel (Sağa / Sola Kaydırılabilir)
        var wpHead = el("div", "os-field");
        wpHead.appendChild(el("label", "", "Arka Plan Duvar Kağıtları · Sağa / Sola Kaydır"));
        var carousel = el("div", "os-wp-carousel");
        carousel.setAttribute("role", "listbox");
        carousel.setAttribute("aria-label", "Duvar kağıdı seçici");
        var dots = el("div", "os-wp-dots");
        var slides = [];

        function syncSelectionUi(id, applyNow) {
          chosenWp = id;
          var idx = list.findIndex(function (w) { return w.id === id; });
          slides.forEach(function (sl, i) {
            var isOn = sl.wp.id === id;
            sl.card.classList.toggle("is-selected", isOn);
            sl.pickBtn.setAttribute("aria-pressed", isOn ? "true" : "false");
            sl.pickBtn.textContent = isOn ? "Seçili" : "Seç";
            if (dots.children[i]) {
              if (i === idx) dots.children[i].setAttribute("aria-current", "true");
              else dots.children[i].removeAttribute("aria-current");
            }
          });
          if (applyNow && typeof ctx.applyWallpaper === "function") {
            ctx.applyWallpaper(id, false);
          }
        }

        function syncPreviewCardsTheme() {
          slides.forEach(function (sl) {
            var isLight = chosenTheme === "light";
            sl.prev.classList.toggle("is-light", isLight);
            var bg = isLight ? (sl.wp.lightPreviewBg || sl.wp.lightBg) : (sl.wp.previewBg || sl.wp.darkBg);
            if (bg) sl.prev.style.background = bg;
          });
        }

        list.forEach(function (wp, idx) {
          var card = el("article", "os-wp-slide" + (wp.id === chosenWp ? " is-selected" : ""));
          card.setAttribute("data-wp-id", wp.id);
          card.setAttribute("data-wp-idx", String(idx));

          var prev = el("div", "os-wp-preview" + (chosenTheme === "light" ? " is-light" : ""));
          prev.style.background = chosenTheme === "light" ? (wp.lightPreviewBg || wp.lightBg || "#fff7f2") : (wp.previewBg || wp.darkBg || "#040b1c");
          prev.appendChild(el("span", "os-wp-preview-badge", wp.badge || "Tema"));

          var sqRow = el("div", "os-wp-mini-squircles");
          (wp.swatches || ["#0D2454", "#2563EB", "#FF6B2B"]).slice(0, 3).forEach(function (hex) {
            var dot = el("span");
            dot.style.background = hex;
            sqRow.appendChild(dot);
          });
          prev.appendChild(sqRow);
          card.appendChild(prev);

          var metaBox = el("div", "os-wp-slide-meta");
          metaBox.appendChild(el("strong", "", wp.name));
          metaBox.appendChild(el("small", "", wp.subtitle || ""));
          card.appendChild(metaBox);

          var pickBtn = el("button", "os-wp-pick-btn", wp.id === chosenWp ? "Seçili" : "Seç");
          pickBtn.type = "button";
          pickBtn.setAttribute("aria-pressed", wp.id === chosenWp ? "true" : "false");
          pickBtn.addEventListener("click", function () {
            hapticTap(8);
            syncSelectionUi(wp.id, true);
            if (typeof ctx.applyWallpaper === "function") ctx.applyWallpaper(wp.id, true);
            showToast("Duvar kağıdı: " + wp.name);
          });
          card.appendChild(pickBtn);

          carousel.appendChild(card);
          slides.push({ wp: wp, card: card, prev: prev, pickBtn: pickBtn });

          var dotBtn = el("button", "os-dot-btn");
          dotBtn.type = "button";
          dotBtn.setAttribute("aria-label", wp.name);
          if (wp.id === chosenWp) dotBtn.setAttribute("aria-current", "true");
          dotBtn.appendChild(el("span"));
          dotBtn.addEventListener("click", function () {
            card.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "center", block: "nearest" });
            syncSelectionUi(wp.id, true);
            if (typeof ctx.applyWallpaper === "function") ctx.applyWallpaper(wp.id, true);
          });
          dots.appendChild(dotBtn);
        });

        function detectCenteredSlide() {
          var rect = carousel.getBoundingClientRect();
          var cx = rect.left + rect.width / 2;
          var best = null;
          var bestDist = Infinity;
          slides.forEach(function (sl) {
            var r = sl.card.getBoundingClientRect();
            var d = Math.abs((r.left + r.width / 2) - cx);
            if (d < bestDist) { bestDist = d; best = sl; }
          });
          if (best && best.wp.id !== chosenWp) syncSelectionUi(best.wp.id, true);
        }

        if ("onscrollsnapchanging" in HTMLElement.prototype) {
          carousel.addEventListener("scrollsnapchanging", function (e) {
            var wid = e.snapTargetInline && e.snapTargetInline.getAttribute("data-wp-id");
            if (wid) syncSelectionUi(wid, true);
          });
        }
        var wpRaf = 0;
        carousel.addEventListener("scroll", function () {
          if (wpRaf) return;
          wpRaf = requestAnimationFrame(function () { wpRaf = 0; detectCenteredSlide(); });
        }, { passive: true });

        wpHead.appendChild(carousel);
        wpHead.appendChild(dots);
        stack.appendChild(wpHead);

        var thList = Array.isArray(B.assistantThemes) && B.assistantThemes.length ? B.assistantThemes : [
          { id: "aurora", name: "Aurora", desc: "Dengeli indigo & parlak cam", bg: "#0f172a", accent: "#6366f1", accent2: "#0ea5e9" },
          { id: "editorial", name: "Editoryal", desc: "Sıcak kâğıt tonu", bg: "#faf8f5", accent: "#b45309", accent2: "#0f766e" },
          { id: "emerald", name: "Zümrüt", desc: "Orman yeşili & ferah vurgu", bg: "#071a14", accent: "#10b981", accent2: "#06b6d4" },
          { id: "coral", name: "Mercan", desc: "Sıcak enerji & net kontrast", bg: "#fff8f6", accent: "#e11d48", accent2: "#f97316" },
          { id: "obsidian", name: "Gece Siyahı", desc: "Ultra temiz siyah alan", bg: "#09090b", accent: "#8b5cf6", accent2: "#3b82f6" },
          { id: "minimal", name: "Sade Beyaz", desc: "Göz yormayan sade beyaz", bg: "#f8fafc", accent: "#0f766e", accent2: "#2563eb" },
          { id: "sunset", name: "Gün Batımı", desc: "Amber & mürdüm geçişi", bg: "#1c1118", accent: "#f59e0b", accent2: "#ec4899" }
        ];
        var activeAsstTheme = document.documentElement.getAttribute("data-assistant-theme") || B.assistantTheme || "aurora";
        var thSec = el("div", "os-field");
        thSec.appendChild(el("label", "", "Asistan Teması (Anında Uygulanır)"));
        var thGrid = el("div", "os-theme-grid");
        var thButtons = [];
        thList.forEach(function (th) {
          var tb = el("button", "os-theme-card");
          tb.type = "button";
          tb.setAttribute("data-theme-pick", th.id);
          tb.setAttribute("aria-pressed", th.id === activeAsstTheme ? "true" : "false");
          tb.setAttribute("aria-label", th.name + " temasını uygula");
          var swRow = el("span", "os-theme-swatches");
          [th.bg, th.accent, th.accent2].forEach(function (hex) {
            if (!hex) return;
            var dot = el("span", "os-theme-swatch");
            dot.style.background = hex;
            swRow.appendChild(dot);
          });
          tb.appendChild(swRow);
          tb.appendChild(el("strong", "", th.name));
          tb.appendChild(el("small", "", th.desc || ""));
          tb.addEventListener("click", function () {
            activeAsstTheme = th.id;
            thButtons.forEach(function (b) { b.setAttribute("aria-pressed", b === tb ? "true" : "false"); });
            if (typeof ctx.applyAssistantTheme === "function") ctx.applyAssistantTheme(th.id, true);
            showToast("Tema uygulandı: " + th.name);
          });
          thButtons.push(tb);
          thGrid.appendChild(tb);
        });
        thSec.appendChild(thGrid);
        stack.appendChild(thSec);

        var foot = el("div", "os-dialog-actions");
        var applyClose = el("button", "btn-pill pri", "Uygula ve Kapat");
        applyClose.type = "button";
        applyClose.addEventListener("click", function () {
          if (typeof ctx.applyWallpaper === "function") ctx.applyWallpaper(chosenWp, true);
          closeModal();
          var selObj = list.find(function (w) { return w.id === chosenWp; });
          showToast("Duvar kağıdı: " + (selObj ? selObj.name : chosenWp));
        });
        foot.appendChild(applyClose);
        stack.appendChild(foot);
        bodyEl.appendChild(stack);

        requestAnimationFrame(function () {
          var curSlide = slides.find(function (s) { return s.wp.id === chosenWp; });
          if (curSlide) curSlide.card.scrollIntoView({ behavior: "auto", inline: "center", block: "nearest" });
        });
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
      applySquircleStyle(sq, meta);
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
        pinnedWidgetEl.appendChild(el("small", "brand-sub", "Fikir Fabrikası ile ilk çalışan modülünü kur."));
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

    function syncParallaxPan() {
      var maxScroll = (pagesEl.scrollWidth || 0) - (pagesEl.clientWidth || 0);
      var pan = maxScroll > 4 ? Math.max(0, Math.min(1, pagesEl.scrollLeft / maxScroll)) : 0.5;
      springboardEl.style.setProperty("--sb-pan", pan.toFixed(4));
    }

    function bindPageSnapSync() {
      if (osState.snapObserver) {
        osState.snapObserver.disconnect();
        osState.snapObserver = null;
      }
      var pageNodes = pagesEl.querySelectorAll(".os-page");
      if (!pageNodes.length) return;
      syncParallaxPan();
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

    if ("onscrollsnapchanging" in HTMLElement.prototype) {
      pagesEl.addEventListener("scrollsnapchanging", function (e) {
        if (e.snapTargetInline) {
          var idx = Number(e.snapTargetInline.getAttribute("data-page-idx") || 0);
          setActiveDot(idx);
        }
      });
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
        syncParallaxPan();
        var w = pagesEl.clientWidth || 1;
        var idx = Math.max(0, Math.round(pagesEl.scrollLeft / w));
        if (idx !== osState.activePage) setActiveDot(idx);
      });
    }, { passive: true });

    // Interactive left-edge swipe back on active app stage
    (function bindEdgeSwipeBack() {
      var edge = { active: false, sx: 0, sy: 0, dx: 0 };
      stageEl.addEventListener("pointerdown", function (e) {
        if (!osState.activeApp || e.clientX > 28) { edge.active = false; return; }
        edge = { active: true, sx: e.clientX, sy: e.clientY, dx: 0 };
      });
      stageEl.addEventListener("pointermove", function (e) {
        if (!edge.active) return;
        var dx = e.clientX - edge.sx;
        var dy = e.clientY - edge.sy;
        if (dx < 8 && Math.abs(dy) > 14) { edge.active = false; stageEl.classList.remove("is-swiping-back"); stageEl.style.transform = ""; return; }
        if (dx > 8 && dx > Math.abs(dy) * 1.2) {
          edge.dx = dx;
          stageEl.classList.add("is-swiping-back");
          stageEl.style.transform = "translate3d(" + Math.min(dx, 260) + "px, 0, 0)";
        }
      });
      function finishEdge() {
        if (!edge.active) return;
        var moved = edge.dx;
        edge.active = false;
        stageEl.classList.remove("is-swiping-back");
        stageEl.style.transform = "";
        if (moved >= 84) {
          hapticTap(8);
          closeApp();
        }
      }
      stageEl.addEventListener("pointerup", finishEdge);
      stageEl.addEventListener("pointercancel", finishEdge);
    })();

    // Home pull-down Spotlight focus
    var homeScrollEl = springboardEl.querySelector(".os-home-scroll");
    if (homeScrollEl && spotInput) {
      var pullSt = { active: false, sx: 0, sy: 0 };
      homeScrollEl.addEventListener("pointerdown", function (e) {
        if (homeScrollEl.scrollTop <= 2 && !e.target.closest(".os-pages") && !e.target.closest("button")) {
          pullSt = { active: true, sx: e.clientX, sy: e.clientY };
        } else {
          pullSt.active = false;
        }
      });
      homeScrollEl.addEventListener("pointerup", function (e) {
        if (!pullSt.active) return;
        pullSt.active = false;
        var dy = e.clientY - pullSt.sy;
        var dx = e.clientX - pullSt.sx;
        if (dy > 68 && dy > Math.abs(dx) * 1.4 && homeScrollEl.scrollTop <= 2) {
          hapticTap(6);
          spotInput.focus();
        }
      });
    }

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
      },
      openWallpaperModal: openWallpaperModal
    };
  }

  global.GitmappAgentOS = { init: init };
})(window);
