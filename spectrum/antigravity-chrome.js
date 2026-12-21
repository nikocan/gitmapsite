/* Gitmapp Antigravity Chrome (v9.10.0)
 * Left sidebar organization, Oti midnight sapphire veil, live voice dock,
 * and native modal feedback dialog shared across Home, Chat, Studio, and Oti.
 */
(function (root) {
  "use strict";

  const SECOND = 1000;
  const MINUTE = 60 * SECOND;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;
  const WEEK = 7 * DAY;
  const MONTH = 30 * DAY;

  function relativeTimeShort(ts, now = Date.now()) {
    const t = Number(ts);
    if (!Number.isFinite(t) || t <= 0) return "";
    const diff = now - t;
    if (diff < MINUTE) return "şimdi";
    if (diff < HOUR) return Math.floor(diff / MINUTE) + " dk";
    if (diff < DAY) return Math.floor(diff / HOUR) + " sa";
    if (diff < WEEK) return Math.floor(diff / DAY) + " g";
    if (diff < MONTH) return Math.floor(diff / WEEK) + " hf";
    try {
      return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(t);
    } catch {
      return Math.floor(diff / MONTH) + " ay";
    }
  }

  function normalizeErrorCopy(text) {
    if (text == null) return "";
    return String(text).replace(/([^.])\.\.(?!\.)/g, "$1.");
  }

  function projectGroupLabel(r, projectsById) {
    if (!r || typeof r !== "object") return "Taslaklar";
    if (r.projectId && projectsById && typeof projectsById.get === "function") {
      const matched = projectsById.get(r.projectId);
      if (matched && String(matched.title || "").trim()) return String(matched.title).trim();
    }
    const explicit = r.projectName || r.project || r.appName || r.repo || (r.git && r.git.repo);
    if (explicit && String(explicit).trim()) return String(explicit).trim();
    if (r.ws && (r.ws.kind === "github" || r.ws.kind === "gitmapp") && String(r.ws.label || "").trim()) {
      return String(r.ws.label).trim();
    }
    if (r.appId && String(r.title || "").trim()) return String(r.title).trim();
    if (r.isChat || r.kind === "chat" || r.mode === "chat") return "Proje dışı sohbetler";
    return "Taslaklar";
  }

  function compareThreads(sortBy, orderMap) {
    return function (a, b) {
      if (sortBy === "name") {
        const na = String(a?.title || a?.name || "").trim();
        const nb = String(b?.title || b?.name || "").trim();
        const cmp = na.localeCompare(nb, "tr", { sensitivity: "base" });
        if (cmp !== 0) return cmp;
      } else if (sortBy === "created") {
        const ca = Number(a?.createdAt || a?.t0 || a?.at || a?.u || 0);
        const cb = Number(b?.createdAt || b?.t0 || b?.at || b?.u || 0);
        if (cb !== ca) return cb - ca;
      } else {
        const ua = Number(a?.u || a?.at || a?.updatedAt || 0);
        const ub = Number(b?.u || b?.at || b?.updatedAt || 0);
        if (ub !== ua) return ub - ua;
      }
      return (orderMap.get(a) ?? 0) - (orderMap.get(b) ?? 0);
    };
  }

  function threadDupKey(item) {
    const name = String(item?.name || item?.title || item?.prompt || "").toLocaleLowerCase("tr").replace(/[….]+$/g, "").replace(/\s+/g, " ").trim();
    return name ? (item.projectId || item.projectName || "") + "|" + name : "";
  }
  /** Aynı projede aynı adı taşıyan oturumları birleştirir. Çalışan ve okunmamış olanlar her zaman ayrı görünür. */
  function collapseDuplicateThreads(items) {
    const out = [];
    const primaryByKey = new Map();
    for (const item of items || []) {
      const k = threadDupKey(item);
      const keepVisible = item.status === "running" || item.unread;
      const primary = k ? primaryByKey.get(k) : null;
      if (!primary || keepVisible) {
        const row = { ...item, dupes: [] };
        out.push(row);
        if (k && !primary) primaryByKey.set(k, row);
        continue;
      }
      primary.dupes.push(item);
    }
    return out;
  }

  function organizeThreads(sessions, options = {}) {
    const list = Array.isArray(sessions) ? sessions.filter(Boolean) : [];
    const pinnedSet = new Set(Array.isArray(options.pinnedKeys) ? options.pinnedKeys : []);
    const archivedSet = new Set(Array.isArray(options.archivedKeys) ? options.archivedKeys : []);
    const groupBy = options.groupBy === "project" ? "project" : "flat";
    const sortBy = ["recent", "created", "name"].includes(options.sortBy) ? options.sortBy : "recent";
    const show = ["all", "unread", "running", "archived"].includes(options.show) ? options.show : "all";

    const orderMap = new Map();
    list.forEach((item, idx) => orderMap.set(item, idx));
    const cmp = compareThreads(sortBy, orderMap);

    let unreadCount = 0;
    let runningCount = 0;
    let archivedCount = 0;
    const activeItems = [];
    const archivedItems = [];

    for (const item of list) {
      if (item.unread) unreadCount += 1;
      if (item.status === "running") runningCount += 1;
      if (archivedSet.has(item.key)) {
        archivedCount += 1;
        archivedItems.push(item);
      } else {
        activeItems.push(item);
      }
    }

    if (show === "archived") {
      const sortedArchived = [...archivedItems].sort(cmp);
      return {
        pinned: [],
        groups: sortedArchived.length ? [{ key: "archived", label: "Arşivlenenler", items: sortedArchived }] : [],
        counts: { total: activeItems.length, pinned: 0, unread: unreadCount, running: runningCount, archived: archivedCount }
      };
    }

    const filtered = activeItems.filter((item) => {
      if (show === "unread") return !!item.unread;
      if (show === "running") return item.status === "running";
      return true;
    });

    const pinned = [];
    const rest = [];
    for (const item of filtered) {
      if (pinnedSet.has(item.key)) pinned.push(item);
      else rest.push(item);
    }

    pinned.sort(cmp);

    let groups = [];
    if (groupBy === "project") {
      const projectsById = options.projectsById || null;
      const map = new Map();
      for (const item of rest) {
        const label = projectGroupLabel(item, projectsById);
        const isLoose = label === "Proje dışı sohbetler" || label === "Taslaklar";
        const key = !isLoose && item.projectId
          ? "proj:" + item.projectId
          : label.toLocaleLowerCase("tr");
        if (!map.has(key)) {
          map.set(key, {
            key,
            label,
            projectId: !isLoose ? (item.projectId || null) : null,
            repo: !isLoose ? (item.repo || item.git?.repo || (item.ws?.kind === "github" ? item.ws.label : "") || "") : "",
            appId: !isLoose ? (item.appId || null) : null,
            items: [],
            latest: 0
          });
        }
        const bucket = map.get(key);
        if (!bucket.projectId && !isLoose && item.projectId) bucket.projectId = item.projectId;
        if (!bucket.repo && !isLoose) bucket.repo = item.repo || item.git?.repo || (item.ws?.kind === "github" ? item.ws.label : "") || "";
        if (!bucket.appId && !isLoose && item.appId) bucket.appId = item.appId;
        bucket.items.push(item);
        const t = Number(item.u || item.at || 0);
        if (t > bucket.latest) bucket.latest = t;
      }
      groups = Array.from(map.values()).map((bucket) => ({
        key: bucket.key,
        label: bucket.label,
        projectId: bucket.projectId,
        repo: bucket.repo,
        appId: bucket.appId,
        items: bucket.items.sort(cmp),
        latest: bucket.latest
      }));
      groups.sort((a, b) => b.latest - a.latest || a.label.localeCompare(b.label, "tr"));
    } else {
      const sortedRest = sortBy === "recent" && pinned.length === 0 && show === "all" && archivedCount === 0
        ? rest
        : [...rest].sort(cmp);
      if (sortedRest.length) {
        groups = [{ key: "all", label: "", items: sortedRest }];
      }
    }

    // v9.63 — Aynı adlı yinelenen çalışmalar tek satırda toplanır (en önemli/yeni olan görünür, diğerleri "+N" altında)
    if (options.collapseDuplicates !== false) groups = groups.map((g) => ({ ...g, items: collapseDuplicateThreads(g.items) }));

    return {
      pinned,
      groups,
      counts: {
        total: activeItems.length,
        pinned: pinned.length,
        unread: unreadCount,
        running: runningCount,
        archived: archivedCount
      }
    };
  }

  const FEEDBACK_CATEGORIES = [
    { id: "bug", label: "Sorun bildir", hint: "Hata, donma veya beklenmeyen davranış" },
    { id: "idea", label: "İyileştirme öner", hint: "Yeni özellik veya akış önerisi" },
    { id: "trust", label: "Güven ve gizlilik", hint: "Yetki, onay veya veri güvenliği notu" },
    { id: "design", label: "Görsel ve düzen", hint: "Hizalama, tipografi veya okunabilirlik" }
  ];

  function buildFeedbackPayload(input = {}) {
    const category = FEEDBACK_CATEGORIES.some((c) => c.id === input.category) ? input.category : "bug";
    const catMeta = FEEDBACK_CATEGORIES.find((c) => c.id === category) || FEEDBACK_CATEGORIES[0];
    const message = String(input.message || "").replace(/\s+/g, " ").trim();
    if (!message) return null;
    const view = String(input.view || "ana").slice(0, 48);
    const appTitle = input.appTitle ? String(input.appTitle).slice(0, 80) : undefined;
    const sessionId = String(input.sessionId || "").slice(0, 80) || undefined;
    return {
      session_id: sessionId,
      type: "feedback",
      query: ("[" + catMeta.label + "] " + message).slice(0, 200),
      category: view,
      meta: {
        fbType: category,
        appTitle,
        w: typeof input.width === "number" ? input.width : undefined
      }
    };
  }

  function formatVoiceTimer(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return String(m).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
  }

  function create({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useRef } = React;

    function OtiNightVeil({ active, ambient = false, otiLive = false, mood = "idle", scope = "shell", enabled = true }) {
      if (!enabled) return null;
      const isLive = Boolean(otiLive || active);
      return html`
        <div
          class=${"oti-night-veil" + (isLive || ambient ? " is-active" : "") + (otiLive ? " is-oti-live" : "")}
          data-scope=${scope}
          data-mood=${mood || "idle"}
          data-oti-live=${otiLive ? "true" : "false"}
          aria-hidden="true"
        >
          <span class="oti-veil-glow"></span>
          <span class="oti-veil-stream"></span>
          <span class="oti-veil-mist"></span>
          <span class="oti-veil-arc"></span>
        </div>
      `;
    }

    function LiveVoiceDock({
      active,
      state = "idle",
      level = 0,
      interim = "",
      elapsed = 0,
      speakerName = "Oti",
      muted = false,
      speakerMuted = false,
      paused = false,
      expanded = false,
      dockedAboveComposer = false,
      statusLabel = "",
      onToggleMute,
      onToggleSpeaker,
      onTogglePause,
      onToggleExpand,
      onEnd,
      onOpenPanel
    }) {
      if (!active) return null;
      const clamped = Math.max(0, Math.min(1, Number(level) || 0));
      const labelMap = {
        listening: "Dinliyorum…",
        speaking: speakerName + " konuşuyor…",
        thinking: "Düşünüyor…",
        working: "Çalışıyor…",
        connecting: "Bağlanıyor…",
        starting: "Bağlanıyor…",
        paused: "Duraklatıldı",
        idle: "Sesli oturum açık"
      };
      const baseLabel = statusLabel || labelMap[state] || labelMap.idle;
      const cleanInterim = interim && String(interim).trim() ? String(interim).trim() : "";
      const hasExpand = !!(onToggleExpand || onOpenPanel);
      const handleExpand = onToggleExpand || onOpenPanel;

      return html`
        <div
          class=${"ag-voice-dock" + (dockedAboveComposer ? " is-composer-dock" : "")}
          data-voice-state=${paused ? "paused" : (state || "idle")}
          data-docked-composer=${dockedAboveComposer ? "true" : "false"}
          role="status"
          aria-live="polite"
          style=${{ "--voice-level": clamped.toFixed(3) }}
        >
          <span class="ag-voice-lead">
            <span class="ag-voice-dots ag-voice-waves" aria-hidden="true">
              <i></i><i></i><i></i>
            </span>
            <strong class="ag-voice-name">${speakerName}</strong>
            ${elapsed > 0 || state !== "connecting" && state !== "starting"
              ? html`<time class="ag-voice-timer" aria-label="Görüşme süresi">${formatVoiceTimer(elapsed)}</time>`
              : html`<span class="ag-voice-state-lbl">${baseLabel}</span>`}
          </span>
          <span class="ag-voice-copy">
            ${cleanInterim
              ? html`<span>${cleanInterim}</span>`
              : (!dockedAboveComposer ? html`<span>${baseLabel}</span>` : (elapsed === 0 && (state === "connecting" || state === "starting") ? null : html`<span class="ag-voice-sub">${baseLabel}</span>`))}
          </span>
          <div class="ag-voice-controls" role="group" aria-label="Sesli görüşme kontrolleri">
            ${onToggleMute && html`
              <button
                type="button"
                class=${"ag-voice-act" + (muted ? " is-muted" : "")}
                onClick=${onToggleMute}
                aria-pressed=${muted}
                aria-label=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"}
                title=${muted ? "Mikrofonu aç" : "Mikrofonu sessize al"}
              >
                ${muted
                  ? html`<svg class="gm-call-glyph gm-call-glyph-mic-off" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.4 4.4A3 3 0 0 1 15 5.8v4.3"/><path d="M9 9.2v1a3 3 0 0 0 4.9 2.3" fill="currentColor" fillOpacity="0.12"/><path d="M5.5 10.6v1.2a6.5 6.5 0 0 0 10.5 5.1M18.5 10.6v1.2c0 .6-.08 1.18-.24 1.72M12 18.3V21.2M8.8 21.2h6.4"/><path d="M3.2 3.2 20.8 20.8" strokeWidth="2"/></svg>`
                  : html`<svg class="gm-call-glyph gm-call-glyph-mic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="2.8" width="6" height="10.4" rx="3" fill="currentColor" fillOpacity="0.18"/><path d="M5.5 10.6v1.2a6.5 6.5 0 0 0 13 0v-1.2M12 18.3V21.2M8.8 21.2h6.4"/></svg>`}
              </button>
            `}
            ${onToggleSpeaker && html`
              <button
                type="button"
                class=${"ag-voice-act" + (speakerMuted ? " is-muted" : "")}
                onClick=${onToggleSpeaker}
                aria-pressed=${speakerMuted}
                aria-label=${speakerMuted ? "Hoparlörü aç" : "Hoparlörü sessize al"}
                title=${speakerMuted ? "Hoparlörü aç" : "Hoparlörü sessize al"}
              >
                ${speakerMuted
                  ? html`<svg class="gm-call-glyph gm-call-glyph-speaker-off" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.2 9.4h3.3l4.6-3.7a.9.9 0 0 1 1.45.7v11.2a.9.9 0 0 1-1.45.7L7.5 14.6H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" fillOpacity="0.14"/><path d="M17 9.6l4.4 4.8M21.4 9.6l-4.4 4.8" strokeWidth="1.95"/></svg>`
                  : html`<svg class="gm-call-glyph gm-call-glyph-speaker" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.2 9.4h3.3l4.6-3.7a.9.9 0 0 1 1.45.7v11.2a.9.9 0 0 1-1.45.7L7.5 14.6H4.2a1.2 1.2 0 0 1-1.2-1.2v-2.8a1.2 1.2 0 0 1 1.2-1.2Z" fill="currentColor" fillOpacity="0.18"/><path d="M16.9 9.1a4.2 4.2 0 0 1 0 5.8"/><path d="M19.6 6.4a8 8 0 0 1 0 11.2" opacity="0.82"/></svg>`}
              </button>
            `}
            ${onTogglePause && html`
              <button
                type="button"
                class=${"ag-voice-act" + (paused ? " is-paused" : "")}
                onClick=${onTogglePause}
                aria-pressed=${paused}
                aria-label=${paused ? "Görüşmeye devam et" : "Görüşmeyi duraklat"}
                title=${paused ? "Devam et" : "Duraklat"}
              >
                <${Icon} n=${paused ? "play" : "pause"} s=${13}/>
              </button>
            `}
            ${hasExpand && html`
              <button
                type="button"
                class="ag-voice-act ag-voice-expand"
                onClick=${handleExpand}
                aria-expanded=${!!expanded}
                aria-label=${expanded ? "Sesli görünümü küçült" : "Sesli görünümü genişlet"}
                title=${expanded ? "Sohbeti göster" : "Sesli görünümü aç"}
              >
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style=${expanded ? { transform: "rotate(180deg)" } : undefined}><path d="m6 15 6-6 6 6"/></svg>
              </button>
            `}
            ${onEnd && html`
              <button
                type="button"
                class="ag-voice-end"
                onClick=${onEnd}
                aria-label="Sesli görüşmeyi bitir"
                title="Sesli görüşmeyi bitir"
              >
                <svg class="gm-call-glyph gm-call-glyph-end" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.2 14.9c-.6-1.1-.4-2.5.6-3.3 2.5-2 5.3-3.1 8.2-3.1s5.7 1.1 8.2 3.1c1 .8 1.2 2.2.6 3.3l-.9 1.6a1.5 1.5 0 0 1-1.9.65l-2.3-.95a1.5 1.5 0 0 1-.92-1.38v-1.25a9.4 9.4 0 0 0-5.56 0v1.25a1.5 1.5 0 0 1-.92 1.38l-2.3.95a1.5 1.5 0 0 1-1.9-.65l-.9-1.6Z" fill="currentColor" fillOpacity="0.22"/></svg>
                <span>Bitir</span>
              </button>
            `}
          </div>
        </div>
      `;
    }

    function SidebarFilterMenu({
      groupBy = "flat",
      sortBy = "recent",
      show = "all",
      autoPin = false,
      archivedCount = 0,
      unreadCount = 0,
      onGroupBy,
      onSortBy,
      onShow,
      onToggleAutoPin,
      onMarkAllRead
    }) {
      const [open, setOpen] = useState(false);
      const wrapRef = useRef(null);
      const triggerRef = useRef(null);
      const hasCustom = groupBy !== "flat" || sortBy !== "recent" || show !== "all";

      useEffect(() => {
        if (!open) return;
        const onDocDown = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
        };
        const onKey = (e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
          }
        };
        document.addEventListener("pointerdown", onDocDown);
        document.addEventListener("keydown", onKey);
        return () => {
          document.removeEventListener("pointerdown", onDocDown);
          document.removeEventListener("keydown", onKey);
        };
      }, [open]);

      return html`
        <div class="ag-filter-wrap" ref=${wrapRef}>
          <button
            ref=${triggerRef}
            type="button"
            class=${"ag-side-filter-btn" + (hasCustom ? " is-active" : "")}
            aria-haspopup="menu"
            aria-expanded=${open}
            aria-label="Sohbet ve akışları filtrele"
            title="Görünüm, sıralama ve filtre"
            onClick=${() => setOpen((v) => !v)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6"></line>
              <line x1="7" y1="12" x2="17" y2="12"></line>
              <line x1="10" y1="18" x2="14" y2="18"></line>
            </svg>
          </button>
          ${open && html`
            <div class="ag-filter-menu" role="menu" aria-label="Sohbet listesi görünümü">
              <div class="ag-fm-group">
                <div class="ag-fm-label">Grupla</div>
                <button type="button" role="menuitemradio" aria-checked=${groupBy === "flat"} class=${groupBy === "flat" ? "is-on" : ""} onClick=${() => { onGroupBy?.("flat"); setOpen(false); }}>
                  <span>Düz liste</span>
                  ${groupBy === "flat" && html`<${Icon} n="check" s=${13}/>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${groupBy === "project"} class=${groupBy === "project" ? "is-on" : ""} onClick=${() => { onGroupBy?.("project"); setOpen(false); }}>
                  <span>Projeler</span>
                  ${groupBy === "project" && html`<${Icon} n="check" s=${13}/>`}
                </button>
              </div>
              <hr class="ag-fm-sep"/>
              <div class="ag-fm-group">
                <div class="ag-fm-label">Sırala</div>
                <button type="button" role="menuitemradio" aria-checked=${sortBy === "recent"} class=${sortBy === "recent" ? "is-on" : ""} onClick=${() => { onSortBy?.("recent"); setOpen(false); }}>
                  <span>Son güncelleme</span>
                  ${sortBy === "recent" && html`<${Icon} n="check" s=${13}/>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${sortBy === "created"} class=${sortBy === "created" ? "is-on" : ""} onClick=${() => { onSortBy?.("created"); setOpen(false); }}>
                  <span>Oluşturulma</span>
                  ${sortBy === "created" && html`<${Icon} n="check" s=${13}/>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${sortBy === "name"} class=${sortBy === "name" ? "is-on" : ""} onClick=${() => { onSortBy?.("name"); setOpen(false); }}>
                  <span>Ada göre</span>
                  ${sortBy === "name" && html`<${Icon} n="check" s=${13}/>`}
                </button>
              </div>
              <hr class="ag-fm-sep"/>
              <div class="ag-fm-group">
                <div class="ag-fm-label">Göster</div>
                <button type="button" role="menuitemradio" aria-checked=${show === "all"} class=${show === "all" ? "is-on" : ""} onClick=${() => { onShow?.("all"); setOpen(false); }}>
                  <span>Tümü</span>
                  ${show === "all" && html`<${Icon} n="check" s=${13}/>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${show === "unread"} class=${show === "unread" ? "is-on" : ""} onClick=${() => { onShow?.("unread"); setOpen(false); }}>
                  <span>Okunmamış</span>
                  ${unreadCount > 0 && html`<span class="ag-fm-count">${unreadCount}</span>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${show === "running"} class=${show === "running" ? "is-on" : ""} onClick=${() => { onShow?.("running"); setOpen(false); }}>
                  <span>Çalışanlar</span>
                  ${show === "running" && html`<${Icon} n="check" s=${13}/>`}
                </button>
                <button type="button" role="menuitemradio" aria-checked=${show === "archived"} class=${show === "archived" ? "is-on" : ""} onClick=${() => { onShow?.("archived"); setOpen(false); }}>
                  <span>Arşiv</span>
                  ${archivedCount > 0 && html`<span class="ag-fm-count">${archivedCount}</span>`}
                </button>
              </div>
              <hr class="ag-fm-sep"/>
              <div class="ag-fm-group">
                <button type="button" role="menuitemcheckbox" aria-checked=${!!autoPin} class=${autoPin ? "is-on" : ""} onClick=${() => { onToggleAutoPin?.(); }}>
                  <${Icon} n="pin" s=${13}/>
                  <span>Çalışanı sabitle</span>
                  ${autoPin && html`<${Icon} n="check" s=${13}/>`}
                </button>
                ${unreadCount > 0 && onMarkAllRead && html`
                  <button type="button" role="menuitem" onClick=${() => { onMarkAllRead(); setOpen(false); }}>
                    <${Icon} n="checkCircle" s=${13}/>
                    <span>Tümünü okundu say</span>
                  </button>
                `}
              </div>
            </div>
          `}
        </div>
      `;
    }

    function FeedbackDialog({ open, contextView = "ana", appTitle = "", sessionId = "", onClose, onSubmitted }) {
      const dlgRef = useRef(null);
      const openerRef = useRef(null);
      const inputRef = useRef(null);
      const [category, setCategory] = useState("bug");
      const [message, setMessage] = useState("");
      const [sending, setSending] = useState(false);

      useEffect(() => {
        const el = dlgRef.current;
        if (!el) return;
        if (open) {
          openerRef.current = document.activeElement;
          if (!el.open && typeof el.showModal === "function") {
            try { el.showModal(); } catch {}
          }
          requestAnimationFrame(() => inputRef.current?.focus());
        } else {
          if (el.open && typeof el.close === "function") {
            try { el.close(); } catch {}
          }
          if (openerRef.current && typeof openerRef.current.focus === "function") {
            try { openerRef.current.focus(); } catch {}
          }
        }
      }, [open]);

      async function handleSubmit(e) {
        e.preventDefault();
        if (sending) return;
        const payload = buildFeedbackPayload({
          category,
          message,
          view: contextView,
          appTitle,
          sessionId,
          width: typeof window !== "undefined" ? window.innerWidth : undefined
        });
        if (!payload) {
          toast?.("Kısaca düşünceni veya karşılaştığın durumu yaz.");
          inputRef.current?.focus();
          return;
        }
        setSending(true);
        try {
          if (api) await api("POST", "/api/events", payload);
          setMessage("");
          onSubmitted?.();
          toast?.("Teşekkürler, geri bildirimin geliştirme ekibine ulaştı.");
          onClose?.();
        } catch (err) {
          toast?.(err?.message || "Geri bildirim gönderilemedi.");
        } finally {
          setSending(false);
        }
      }

      function onBackdropClick(e) {
        const el = dlgRef.current;
        if (!el || e.target !== el) return;
        const rect = el.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose?.();
      }

      if (!open) return null;

      const selectedCat = FEEDBACK_CATEGORIES.find((c) => c.id === category) || FEEDBACK_CATEGORIES[0];

      return html`
        <dialog
          ref=${dlgRef}
          class="ag-feedback-dialog"
          closedby="any"
          aria-labelledby="ag-fb-title"
          aria-describedby="ag-fb-desc"
          onCancel=${(e) => { e.preventDefault(); onClose?.(); }}
          onClick=${onBackdropClick}
        >
          <div class="ag-fb-panel">
            <header class="ag-fb-head">
              <div>
                <h2 id="ag-fb-title">Geri bildirim gönder</h2>
                <p id="ag-fb-desc">Ne ters gitti, ne eksik kaldı ya da neyi sevdin? Kısa notun doğrudan ekibe ulaşır.</p>
              </div>
              <button
                type="button"
                class="ag-fb-close"
                aria-label="Kapat"
                title="Kapat"
                onClick=${onClose}
              >
                <${Icon} n="x" s=${16}/>
              </button>
            </header>

            <form class="ag-fb-form" onSubmit=${handleSubmit}>
              <div class="ag-fb-cats" role="radiogroup" aria-label="Geri bildirim türü">
                ${FEEDBACK_CATEGORIES.map((item) => html`
                  <button
                    key=${item.id}
                    type="button"
                    role="radio"
                    aria-checked=${category === item.id}
                    class=${"ag-fb-cat" + (category === item.id ? " is-on" : "")}
                    onClick=${() => setCategory(item.id)}
                  >
                    ${item.label}
                  </button>
                `)}
              </div>

              <label class="ag-fb-field" htmlFor="ag-fb-msg">
                <span>Açıklama <small>${selectedCat.hint}</small></span>
                <textarea
                  ref=${inputRef}
                  id="ag-fb-msg"
                  aria-label="Geri bildirim açıklaması"
                  rows="4"
                  maxLength="600"
                  placeholder="Örn. Soldaki akış başlıkları uzun olunca..."
                  value=${message}
                  onInput=${(e) => setMessage(e.target.value)}
                ></textarea>
              </label>

              <div class="ag-fb-meta">
                <span class="ag-fb-context">
                  <${Icon} n="shield" s=${13}/>
                  Bağlam: ${appTitle ? appTitle + " · " : ""}${contextView}
                </span>
                <span class="ag-fb-count">${message.trim().length}/600</span>
              </div>

              <footer class="ag-fb-foot">
                <button type="button" class="ag-fb-cancel" onClick=${onClose}>Vazgeç</button>
                <button type="submit" class="ag-fb-send" disabled=${sending || !message.trim()}>
                  ${sending ? "Gönderiliyor…" : "Gönder"}
                </button>
              </footer>
            </form>
          </div>
        </dialog>
      `;
    }

    return {
      OtiNightVeil,
      LiveVoiceDock,
      SidebarFilterMenu,
      FeedbackDialog,
      relativeTimeShort,
      projectGroupLabel,
      organizeThreads,
      buildFeedbackPayload,
      normalizeErrorCopy
    };
  }

  root.GitmappAntigravityChrome = {
    relativeTimeShort,
    projectGroupLabel,
    organizeThreads,
    buildFeedbackPayload,
    normalizeErrorCopy,
    FEEDBACK_CATEGORIES,
    create
  };
})(typeof window !== "undefined" ? window : globalThis);
