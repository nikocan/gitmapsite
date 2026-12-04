/* Presentation only: the host owns work, documents, project identity and modes. */
(function (root) {
  "use strict";
  const MODES = Object.freeze([
    { id: "chat", label: "Sohbet", icon: "msgSpark" },
    { id: "code", label: "Çalışma", icon: "codeXml" },
    { id: "design", label: "Tasarım", icon: "palette" }
  ]);
  const ASSISTANT = { id: "assistant", label: "Proje asistanı", icon: "gitmappAgent" };
  const PICKER_ITEMS = [...MODES, ASSISTANT];
  const TOOLS = Object.freeze({
    chat: [["skills", "Beceriler", "layers"], ["media", "Görsel ve medya", "image"], ["templates", "Şablonlar", "layout"]],
    code: [["code", "Dosya ve kod", "codeXml", true], ["diff", "Değişiklikler", "gitCompare", true], ["preview", "Önizleme", "eye", true], ["versions", "Sürüm geçmişi", "history"], ["skills", "Beceriler", "layers"]],
    design: [["design", "Tasarım sahnesi", "palette"], ["properties", "Özellikler", "sliders", true], ["media", "Görsel ve medya", "image"], ["templates", "Şablonlar", "layout"], ["skills", "Beceriler", "layers"]]
  });
  const LABELS = Object.freeze({ connected: "Bağlı", linked: "Giriş hesabı", disconnected: "Bağlı değil", unconfigured: "Kurulum gerekli", expired: "Yeniden bağla", limited: "Erişim sınırlı", rate_limited: "Daha sonra dene", error: "Kontrol edilemedi", unknown: "Doğrulanmadı" });
  const text = (value, limit = 180) => typeof value === "string" ? value.trim().slice(0, limit) : "";
  const modeOf = value => MODES.some(mode => mode.id === value) ? value : "code";
  const count = value => Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  function relevantConnectors(items, mode) {
    const seen = new Set();
    return (Array.isArray(items) ? items : []).filter(item => {
      if (!item || !/^[a-z0-9][a-z0-9_-]*$/i.test(item.id || "") || seen.has(item.id)) return false;
      seen.add(item.id);
      if (mode === "chat") return true;
      return mode === "design" ? item.category === "creative" || ["canva", "higgsfield"].includes(item.id)
        : item.category === "development" || ["github", "hostinger"].includes(item.id);
    }).sort((a, b) => Number(b.status === "connected") - Number(a.status === "connected")).slice(0, 8);
  }
  root.GM_WORKSPACE_NAVIGATION = function ({ React, Icon }) {
    const h = React.createElement;
    const icon = (name, size = 17) => Icon ? h(Icon, { n: name, s: size }) : null;
    function WorkspaceModePicker({ mode, onMode, disabled = false }) {
      const active = mode === ASSISTANT.id ? mode : modeOf(mode);
      const moveFocus = event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        const buttons = [...event.currentTarget.querySelectorAll("button:not(:disabled)")];
        const index = buttons.indexOf(event.target.closest("button"));
        if (index < 0 || !buttons.length) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
          : (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next].focus();
      };
      return h("div", { className: "workspace-sections", role: "group", "aria-label": "Çalışma modu" },
        h("div", { className: "workspace-mode-segments", onKeyDown: moveFocus }, MODES.filter(item => item.id !== "design").map(item => h("button", {
          key: item.id, type: "button", disabled, title: item.label, "aria-label": item.label,
          "data-workspace-mode": item.id, "aria-pressed": (active === ASSISTANT.id ? "chat" : active === "design" ? "code" : active) === item.id,
          className: "workspace-mode-button", onClick: () => { if (!disabled) onMode?.(item.id); }
        }, h("span", null, item.label)))),
        h("button", { type: "button", disabled, title: ASSISTANT.label, "aria-label": ASSISTANT.label,
          "aria-pressed": active === ASSISTANT.id, className: "workspace-assistant-button",
          onClick: () => { if (!disabled) onMode?.(ASSISTANT.id); }
        }, icon(ASSISTANT.icon, 22)));
    }
    function ContextNavigation({ mode, project = {}, current = {}, tasks, connectors, connectorsLoading = false, connectorsError, onMode, onAction, onConnector, onTasks }) {
      const selectedMode = mode === ASSISTANT.id ? "chat" : modeOf(mode), services = relevantConnectors(connectors, selectedMode);
      const running = Array.isArray(tasks?.running) ? tasks.running.length : count(tasks?.count);
      const queue = count(current.queue), title = text(project.title) || "Yeni çalışma";
      const currentLabel = current.awaiting ? "Onayını bekliyor" : current.busy ? "Çalışma sürüyor" : queue ? queue + " istek sırada" : "";
      const action = (id, label, symbol, disabled = false) => h("button", { key: id, type: "button", className: "nav workspace-context-action", disabled: disabled || typeof onAction !== "function", onClick: () => { if (!disabled) onAction?.(id); } }, icon(symbol), h("span", null, label));
      return h("section", { className: "workspace-context-nav", "aria-label": "Çalışma araçları" },
        h("button", { type: "button", className: "nav workspace-assistant-link", "aria-pressed": mode === ASSISTANT.id, disabled: !onMode, onClick: () => onMode(ASSISTANT.id) }, icon(ASSISTANT.icon), ASSISTANT.label),
        h("div", { className: "workspace-mode-tabs", role: "group", "aria-label": "Çalışma modları" }, MODES.map(item => h("button", { key: item.id, type: "button", "aria-pressed": mode === item.id, disabled: typeof onMode !== "function", onClick: () => onMode?.(item.id) }, icon(item.icon, 18), h("span", null, item.label)))),
        currentLabel && h("div", { className: "workspace-current-work", role: "status", "aria-live": "polite" }, icon(current.awaiting ? "clock" : "activity", 15), h("span", null, currentLabel, current.busy && queue ? " · " + queue + " istek sırada" : ""), text(current.title) && h("small", null, text(current.title))),
        running > 0 && h("button", { type: "button", className: "nav workspace-task-link", onClick: () => onTasks?.(), disabled: typeof onTasks !== "function" }, icon("activity"), h("span", null, "Hesabındaki işler"), h("small", null, running + " sürüyor")),
        h("div", { className: "workspace-project-context" }, h("strong", { title }, title), text(project.branch) && h("small", { title: text(project.branch) }, icon("branch", 12), text(project.branch))),
        h("div", { className: "workspace-context-tools", role: "group", "aria-label": MODES.find(item => item.id === selectedMode).label + " araçları" }, TOOLS[selectedMode].map(([id, label, symbol, documentRequired]) => action(id, label, symbol, !!documentRequired && !project.hasDocument))),
        h("div", { className: "workspace-nav-group" }, h("h3", { className: "workspace-nav-group-title" }, "Bağlantılar"),
          connectorsLoading && h("p", { className: "workspace-context-note", role: "status" }, "Bağlantılar kontrol ediliyor…"),
          connectorsError && h("p", { className: "workspace-context-note", role: "status" }, "Bağlantı durumu alınamadı. Bağlantılar bölümünden yeniden dene."),
          !connectorsLoading && !connectorsError && !services.length && selectedMode === "design" && h("p", { className: "workspace-context-note" }, "Bu modda bağlı hizmet yok."),
          selectedMode !== "design" && h("button", {type:"button", className:"nav workspace-connector-link", disabled:typeof onConnector !== "function", onClick:()=>onConnector?.("drive")}, icon("drive"), h("span", null, "Google Drive"), h("small", null, "Dosya seç")),
          services.map(item => h("button", { key: item.id, type: "button", className: "nav workspace-connector-link", disabled: typeof onConnector !== "function", onClick: () => onConnector?.(item.id), "aria-label": (text(item.name) || item.id) + " bağlantısını incele" }, icon(({github:"github",canva:"palette",higgsfield:"video",hostinger:"server"})[item.id] || "plug"), h("span", null, text(item.name) || item.id), h("small", null, Object.hasOwn(LABELS, item.status) ? LABELS[item.status] : LABELS.unknown)))
        )
      );
    }
    function ProjectBrief({ project, onDraft, onView, busy }) {
      const status = !project ? "Bir fikirle başla" : project.awaiting ? "Onayın bekleniyor" : project.busy ? "Çalışma sürüyor" : project.error ? "Son adım tamamlanamadı" : project.hasDocument ? "Önizleme hazır" : "Proje taslağı";
      const draft = (label, symbol, prompt) => h("button", { type: "button", className: "btn g s", disabled: busy, onClick: () => onDraft(prompt) }, icon(symbol, 15), label);
      const open = (label, symbol, view) => h("button", { type: "button", className: "btn g s", onClick: () => onView(view) }, icon(symbol, 15), label);
      return h("section", { className: "project-brief", "aria-label": ASSISTANT.label },
        h("div", { className: "project-brief-title" }, icon(ASSISTANT.icon, 20), h("h2", null, project?.title || ASSISTANT.label)),
        h("p", { role: "status" }, [project?.branch, status, project?.queue ? project.queue + " istek sırada" : ""].filter(Boolean).join(" · ")),
        project?.lastRequest && h("p", null, h("strong", null, "Son istek"), " ", project.lastRequest),
        (project?.error || project?.lastReply) && h("p", null, h("strong", null, project.error ? "Hata" : "Son yanıt"), " ", project.error || project.lastReply),
        project?.issueCount != null && h("p", null, h("strong", null, "Önizleme denetimi"), " ", project.issueCount ? project.issueCount + " bulgu" + (project.firstIssue ? " · " + project.firstIssue : "") : "Sorun bildirilmedi."),
        h("div", { className: "project-brief-actions" },
          project?.firstIssue && draft("Bulguyu incele", "alert", "Önizleme denetimindeki şu bulguyu incele ve ilgili ekran için bir düzeltme öner.\n\n" + project.firstIssue),
          project?.awaiting && open("Onayı incele", "clock", "approval"),
          draft("Planla", "layers", "Projenin hedefini ve mevcut durumunu kullanarak geliştirme adımlarını ve kabul ölçütlerini öner."),
          draft("Tasarım öner", "palette", "Kullanıcı akışını, ekran yerleşimini ve etkileşimleri tasarla. Varsa açık projenin ekranlarını ve son isteğimi temel al."),
          draft("Geliştir", "codeXml", "Konuştuğumuz hedefi ve son tasarım kararlarını kullanarak Stüdyo’da geliştirmeyi başlat. Çıktıyı önizlemeye hazırla."),
          project?.hasDocument && open("Tasarımda aç", "palette", "design"),
          project?.hasDocument && open("Önizle", "eye", "preview")
        )
      );
    }
    return { ContextNavigation, WorkspaceModePicker, ProjectBrief, toolsByMode: TOOLS, relevantConnectors };
  };
})(typeof window === "undefined" ? globalThis : window);
