// Gitmapp v6.75.0 — Antigravity Akış Zaman Çizelgesi, Akıl Yürütme Etiketleri ve Canlı Çalışan Görev Rıhtımı.
// Dış bağımlılık yok; React + htm ile tarayıcıda doğrudan ve Node VM testlerinde çalışır.
(function (global) {
  "use strict";

  const SOL_RE = /^(?:openai\/)?gpt-6\.2-sol$/i;
  const CARBON_RE = /^(?:(?:google|antigravity)\/)?gemini-4-(?:carbon|neon)(?:[-.]|$)/i;
  const OPENAI_REASON_RE = /^(?:openai\/)?(?:gpt-[5-9]|o[1-9])(?![a-z])/i;
  const GEMINI_REASON_RE = /^(?:(?:google|antigravity)\/)?gemini-(?:2\.5|[3-9])(?![0-9])/i;
  const OPEN_REASON_RE = /(?:^|\/)(?:deepseek-r1|qwq)(?:[-.]|$)/i;

  const REASONING_EFFORT_LABELS = Object.freeze({
    default: "Varsayılan",
    low: "Düşük",
    medium: "Orta",
    high: "Yüksek",
    xhigh: "Çok yüksek",
    max: "En yüksek"
  });

  function supportsReasoningModel(model) {
    const id = String(model || "").trim();
    if (!id) return false;
    return SOL_RE.test(id) || CARBON_RE.test(id) || OPENAI_REASON_RE.test(id) || GEMINI_REASON_RE.test(id) || OPEN_REASON_RE.test(id);
  }

  function reasoningEffortsFor(model) {
    const id = String(model || "").trim();
    if (SOL_RE.test(id) || CARBON_RE.test(id)) {
      return [
        ["default", "Sağlayıcı varsayılanı"],
        ["low", "Düşük"],
        ["medium", "Orta"],
        ["high", "Yüksek"],
        ["xhigh", "Çok yüksek"],
        ["max", "En yüksek"]
      ];
    }
    return [
      ["default", "Sağlayıcı varsayılanı"],
      ["low", "Düşük"],
      ["medium", "Orta"],
      ["high", "Yüksek"]
    ];
  }

  function formatFlowDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return "";
    if (ms < 1000) return "<1 sn";
    const totalSec = Math.max(1, Math.round(ms / 1000));
    if (totalSec < 60) return totalSec + " sn";
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return secs ? `${mins} dk ${secs} sn` : `${mins} dk`;
  }

  const WAIT_PHASES = new Set(["ci", "deploy"]);
  const WAIT_TOOLS = new Set(["checks", "workflow", "run_workflow"]);

  function isWaitStep(event) {
    if (!event || event.kind === "commentary") return false;
    return WAIT_PHASES.has(event.phase) || WAIT_TOOLS.has(event.tool);
  }

  function stepDuration(event, now, running) {
    if (Number.isFinite(event?.durationMs)) return event.durationMs;
    if (running && event?.status === "running" && Number.isFinite(event.startedAt)) {
      return Math.max(0, now - event.startedAt);
    }
    if (Number.isFinite(event?.at) && Number.isFinite(event?.startedAt)) {
      return Math.max(0, event.at - event.startedAt);
    }
    return null;
  }

  function groupActivityTimeline(events, opts) {
    const list = Array.isArray(events) ? events : [];
    const running = !!opts?.running;
    const now = Number.isFinite(opts?.now) ? opts.now : Date.now();
    const groups = [];
    let currentWork = null;

    const flushWork = () => {
      if (!currentWork) return;
      const steps = currentWork.steps;
      const hasRunning = running && steps.some((s) => s.status === "running");
      const hasFailed = steps.some((s) => s.status === "failed");
      const hasCancelled = steps.some((s) => s.status === "cancelled");
      const hasWaiting = steps.some((s) => s.status === "waiting");
      const starts = steps.map((s) => s.startedAt ?? s.at).filter(Number.isFinite);
      const ends = steps.map((s) => (hasRunning && s.status === "running" ? now : (s.at ?? s.startedAt))).filter(Number.isFinite);
      let durationMs = null;
      if (starts.length && ends.length) {
        durationMs = Math.max(0, Math.max(...ends) - Math.min(...starts));
      } else {
        const sum = steps.reduce((acc, s) => acc + (Number.isFinite(s.durationMs) ? s.durationMs : 0), 0);
        if (sum > 0) durationMs = sum;
      }
      groups.push({
        type: "work",
        id: "work-" + (steps[0]?.id || groups.length),
        steps,
        running: hasRunning,
        status: hasRunning ? "running" : hasFailed ? "failed" : hasCancelled ? "cancelled" : hasWaiting ? "waiting" : "completed",
        durationMs
      });
      currentWork = null;
    };

    for (const ev of list) {
      if (!ev) continue;
      if (ev.kind === "commentary" && ev.status === "completed") {
        flushWork();
        groups.push({
          type: "milestone",
          id: ev.id,
          event: ev,
          text: ev.text || "",
          href: ev.href || ev.meta?.url || "",
          meta: ev.meta || null
        });
        continue;
      }
      if (isWaitStep(ev)) {
        flushWork();
        groups.push({
          type: "wait",
          id: ev.id,
          event: ev,
          status: ev.status === "running" && !running ? (opts?.stopped ? "cancelled" : "waiting") : ev.status,
          durationMs: stepDuration(ev, now, running)
        });
        continue;
      }
      if (!currentWork) currentWork = { steps: [] };
      currentWork.steps.push(ev);
    }
    flushWork();
    return groups;
  }

  function tokenizeMilestoneText(text) {
    const raw = String(text || "");
    if (!raw) return [];
    const tokens = [];
    const re = /`([^`\n]{1,120})`|(\bhttps:\/\/[^\s<>)]{4,200})|(\bPR\s*#\d+\b)/g;
    let last = 0;
    let match;
    while ((match = re.exec(raw)) !== null) {
      if (match.index > last) tokens.push({ type: "text", value: raw.slice(last, match.index) });
      if (match[1]) tokens.push({ type: "code", value: match[1] });
      else if (match[2]) tokens.push({ type: "url", value: match[2] });
      else if (match[3]) tokens.push({ type: "pr", value: match[3] });
      last = match.index + match[0].length;
    }
    if (last < raw.length) tokens.push({ type: "text", value: raw.slice(last) });
    return tokens;
  }

  const ICON_MAP = {
    model: "cpu",
    generation: "code",
    repository: "gitmappAgent",
    list: "folder",
    read: "file",
    grep: "search",
    edit: "edit",
    write: "file",
    run_script: "code",
    run_workflow: "play",
    workflow: "play",
    checks: "shield",
    code: "code",
    check: "shield",
    validation: "shield",
    save: "branch",
    git: "branch",
    github: "github",
    connector: "plug",
    design: "palette",
    search: "search"
  };

  function iconForTool(tool) {
    return ICON_MAP[tool] || "plug";
  }

  function classifyStepActor(event) {
    const tool = String(event?.tool || "").toLowerCase();
    const id = String(event?.id || "").toLowerCase();
    const text = String(event?.text || "").toLowerCase();
    if (tool === "validation" || tool === "checks" || tool === "check" || id.includes("supervisor") || /denetmen|jüri|juri|jury|doğrulam/.test(text)) {
      return { id: "supervisor", label: "Denetmen" };
    }
    if (tool === "github" || tool === "git" || tool === "save" || tool === "repository" || /github|depo|dal|commit|pr\s*#/.test(text)) {
      return { id: "repo", label: "Depo" };
    }
    if (tool === "model" || tool === "generation" || /dil modeli|kod üret|yanıt üret|akış|model/.test(text)) {
      return { id: "model", label: "Dil Modeli" };
    }
    return { id: "agent", label: "Ajan" };
  }

  function computeModelVelocity(speed = {}, elapsedSec = 0) {
    const chars = Math.max(0, Number(speed?.chars) || 0);
    const estTokens = Math.max(0, Number(speed?.tokens) || Math.round(chars / 3.8));
    const ttftMs = Number.isFinite(speed?.ttftMs) && speed.ttftMs >= 0 ? speed.ttftMs : null;
    const ttftSec = ttftMs !== null ? Number((ttftMs / 1000).toFixed(1)) : null;
    const totalMs = Number.isFinite(speed?.streamMs) && speed.streamMs > 0
      ? speed.streamMs
      : Math.max(400, (Math.max(1, Number(elapsedSec) || 1) * 1000) - (ttftMs || 0));
    const activeSec = Math.max(0.35, totalMs / 1000);
    const tokPerSec = estTokens > 0 ? Math.max(12, Math.min(260, Math.round(estTokens / activeSec))) : 0;
    const tier = tokPerSec >= 115 ? "ultra" : tokPerSec >= 65 ? "fast" : tokPerSec > 0 ? "deep" : "idle";
    const tierLabel = tokPerSec >= 115 ? "Ultra Hızlı" : tokPerSec >= 65 ? "Akıcı" : tokPerSec > 0 ? "Derin Sentez" : "";
    return { chars, estTokens, ttftSec, tokPerSec, tier, tierLabel };
  }

  function GitmappAntigravityFlow({ React, html, Icon }) {
    const { useState, useEffect, useMemo } = React;

    function MilestoneText({ text, href, meta }) {
      const tokens = useMemo(() => tokenizeMilestoneText(text), [text]);
      const prLabel = meta?.repo && meta?.pr
        ? `${String(meta.repo).split("/").pop()}#${meta.pr}`
        : href && /\/pull\/\d+/.test(href)
          ? `PR #${href.split("/").at(-1)} aç`
          : "";

      return html`<p class="conversation-activity-note ag-flow-milestone">
        <span class="ag-flow-milestone-copy">${tokens.map((tok, i) => {
          if (tok.type === "code") return html`<code key=${i} class="ag-flow-code">${tok.value}</code>`;
          if (tok.type === "url") return html`<a key=${i} class="ag-flow-link" href=${tok.value} target="_blank" rel="noopener">${tok.value}</a>`;
          if (tok.type === "pr") return html`<strong key=${i} class="ag-flow-pr-tag">${tok.value}</strong>`;
          return tok.value;
        })}</span>
        ${(meta?.branch || meta?.sha || meta?.workflow || href) && html`<span class="ag-flow-pills">
          ${meta?.branch && html`<code class="ag-flow-pill">${meta.branch}${meta.base ? ` → ${meta.base}` : ""}</code>`}
          ${meta?.sha && html`<code class="ag-flow-pill ag-flow-pill-sha">${meta.sha}</code>`}
          ${meta?.workflow && html`<code class="ag-flow-pill">${meta.workflow}</code>`}
          ${href && html`<a class="ag-flow-pill ag-flow-pill-link" href=${href} target="_blank" rel="noopener"><${Icon} n="branch" s=${12}/><span>${prLabel || "Bağlantıyı aç"}</span></a>`}
        </span>`}
      </p>`;
    }

    function StepRow({ event, running, pending, stopped, now }) {
      const interrupted = event.status === "running" && !running;
      const state = interrupted ? (stopped ? "cancelled" : "waiting") : event.status;
      const icon = state === "failed" ? "alert" : state === "cancelled" ? "stop" : state === "waiting" ? "clock" : iconForTool(event.tool);
      const dur = formatFlowDuration(stepDuration(event, now, running));
      const showDetail = event.detail && !String(event.text || "").includes(event.detail);
      const actor = classifyStepActor(event);
      return html`<div key=${event.id} class="conversation-activity-step ag-flow-step" data-state=${state} data-actor=${actor.id}>
        <span class=${"ag-flow-step-ic" + (state === "running" ? " is-running" : "")} aria-hidden="true"><${Icon} n=${icon} s=${13}/></span>
        <em class=${"ag-step-actor is-" + actor.id}>${actor.label}</em>
        <span class=${"ag-flow-step-text" + (state === "running" ? " shimmer" : "")}>
          ${event.text}${interrupted ? (stopped ? " · durduruldu" : pending ? " · durum bekleniyor" : " · son durum alınamadı") : ""}
          ${showDetail && html` <code class="ag-flow-step-detail">${event.detail}</code>`}
        </span>
        ${dur && html`<time class="ag-flow-step-time">${dur}</time>`}
      </div>`;
    }

    function WorkGroup({ group, running, pending, stopped, now, defaultOpen }) {
      const [open, setOpen] = useState(!!defaultOpen || group.steps.length <= 2 || group.status === "failed");
      const dur = formatFlowDuration(group.durationMs);
      const count = group.steps.length;
      const summaryLabel = group.running
        ? (dur ? `${dur} çalışılıyor` : "Çalışılıyor")
        : group.status === "failed"
          ? (dur ? `${dur} · sorun bulundu` : "Adımda sorun bulundu")
          : group.status === "cancelled"
            ? (dur ? `${dur} · durduruldu` : "Durduruldu")
            : (dur ? `${dur} çalışıldı` : `${count} adım tamamlandı`);
      const countBadge = count > 1 ? ` · ${count} adım` : "";
      const actors = [...new Set(group.steps.map((s) => classifyStepActor(s).label))].slice(0, 3);
      const lastText = String(group.steps.at(-1)?.text || "").trim().slice(0, 72);
      const summaryPreview = !open && lastText ? ` · ${actors.join(" → ")}: ${lastText}` : "";

      return html`<div class="ag-flow-work" data-state=${group.status} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-flow-work-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class=${group.running ? "shimmer" : ""}>${summaryLabel}${countBadge}${summaryPreview && html`<small class="ag-flow-summary-preview">${summaryPreview}</small>`}</span>
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${13}/>
        </button>
        ${open && html`<div class="ag-flow-work-list">
          ${group.steps.map((step) => html`<${StepRow} key=${step.id} event=${step} running=${running} pending=${pending} stopped=${stopped} now=${now}/>`)}
        </div>`}
      </div>`;
    }

    function WaitRow({ group, running, pending, stopped, now }) {
      const [open, setOpen] = useState(group.status === "failed");
      const ev = group.event;
      const dur = formatFlowDuration(group.durationMs);
      const label = ev.text || (ev.phase === "deploy" ? "Yayın iş akışı izleniyor" : "Kontroller izleniyor");
      return html`<div class="ag-flow-wait" data-state=${group.status}>
        <button type="button" class="ag-flow-wait-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class=${group.status === "running" ? "shimmer" : ""}>${label}</span>
          ${dur && html`<time class="ag-flow-wait-time">${dur}</time>`}
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${13}/>
        </button>
        ${open && html`<div class="ag-flow-work-list">
          <${StepRow} event=${ev} running=${running} pending=${pending} stopped=${stopped} now=${now}/>
        </div>`}
      </div>`;
    }

    function AntigravityFlowFeed({ events = [], running = false, pending = false, stopped = false, omit = null }) {
      const [now, setNow] = useState(() => Date.now());
      useEffect(() => {
        if (!running) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
      }, [running]);

      const visible = useMemo(() => (Array.isArray(events) ? events : []).filter((e) => e && e !== omit), [events, omit]);
      const groups = useMemo(() => groupActivityTimeline(visible, { running, stopped, now }), [visible, running, stopped, now]);
      if (!groups.length) return null;

      return html`<div class="conversation-activity ag-flow" data-running=${running} aria-label="Çalışma adımları">
        ${groups.map((group) => {
          if (group.type === "milestone") {
            return html`<${MilestoneText} key=${group.id} text=${group.text} href=${group.href} meta=${group.meta}/>`;
          }
          if (group.type === "wait") {
            return html`<${WaitRow} key=${group.id} group=${group} running=${running} pending=${pending} stopped=${stopped} now=${now}/>`;
          }
          return html`<${WorkGroup} key=${group.id} group=${group} running=${running} pending=${pending} stopped=${stopped} now=${now} defaultOpen=${group.running && groups.at(-1) === group}/>`;
        })}
      </div>`;
    }

    function FlowStageTelemetry({
      workspace = null,
      modelName = "",
      effortLabel = "",
      speed = null,
      elapsedSec = 0,
      running = false,
      mode = "html",
      skillCount = 0,
      supervisor = null,
      onOpenWorkspace = null
    }) {
      const vel = useMemo(() => computeModelVelocity(speed, elapsedSec), [speed?.chars, speed?.tokens, speed?.ttftMs, speed?.streamMs, elapsedSec]);
      const wsRepo = workspace?.repo || "";
      const wsBranch = workspace?.branch || (wsRepo ? "main" : "");
      const wsTitle = workspace?.title || "";
      const wsLabel = wsRepo
        ? `GitHub · ${wsRepo}${wsBranch ? " · " + wsBranch : ""}`
        : workspace?.isCloud
          ? `Gitmapp Bulut · ${wsTitle || "Proje"}`
          : wsTitle
            ? `Yerel Taslak · ${wsTitle}`
            : "Yerel Stüdyo Taslağı";
      const wsIcon = wsRepo ? "github" : workspace?.isCloud ? "cloud" : "folder";

      const agentDuty = mode === "patch"
        ? `Cerrahi Yama${skillCount ? " · " + skillCount + " beceri" : ""}`
        : `Bağlam & Doğrulama${skillCount ? " · " + skillCount + " beceri" : ""}`;

      return html`<div class="ag-stage-telemetry" role="group" aria-label="Antigravity çalışma yeri, ajan ve dil modeli hızı">
        ${onOpenWorkspace ? html`
          <button type="button" class=${"ag-tele-chip is-repo" + (wsRepo ? " has-gh" : "")} aria-label=${"Çalışılan depo ve ortam: " + wsLabel} title="Çalışma ortamını veya GitHub deposunu değiştir" onClick=${onOpenWorkspace}>
            <${Icon} n=${wsIcon} s=${12}/>
            <span>${wsLabel}</span>
          </button>
        ` : html`
          <span class=${"ag-tele-chip is-repo" + (wsRepo ? " has-gh" : "")} title=${"Çalışılan ortam: " + wsLabel}>
            <${Icon} n=${wsIcon} s=${12}/>
            <span>${wsLabel}</span>
          </span>
        `}
        ${modelName && html`
          <span class=${"ag-tele-chip is-model" + (running ? " is-streaming" : "")} title="Üretimi gerçekleştiren dil modeli ve canlı akış hızı">
            <${Icon} n="sparkles" s=${12}/>
            <b>Dil Modeli:</b>
            <span>${modelName}${effortLabel ? " · " + effortLabel : ""}</span>
            ${vel.tokPerSec > 0 && html`<em class=${"ag-speed-pill tier-" + vel.tier}>⚡ ${vel.tokPerSec} tok/sn${vel.ttftSec !== null ? ` · ${vel.ttftSec} sn` : ""}</em>`}
          </span>
        `}
        <span class="ag-tele-chip is-agent" title="Depo okuma, beceri enjeksiyonu, yama ve doğrulamayı Gitmapp Ajanı yürütür">
          <${Icon} n="cpu" s=${12}/>
          <b>Ajan:</b>
          <span>${agentDuty}</span>
        </span>
        ${supervisor?.jury && html`
          <span class="ag-tele-chip is-award" title="Awwwards /jüri puanı (%40 Tasarım · %30 Kullanılabilirlik · %20 Yaratıcılık · %10 İçerik)">
            <${Icon} n="star" s=${12}/>
            <b>Jüri ${supervisor.jury.totalScore}/10</b>
          </span>
        `}
      </div>`;
    }

    function RunningTaskDock({
      tasks = [],
      label = "",
      command = "",
      elapsedSec = null,
      metaText = "",
      cancelling = false,
      onStop = null,
      onOpenFlow = null,
      flowId = "",
      flowOpen = false,
      statusRole = false
    }) {
      const [expanded, setExpanded] = useState(false);
      const activeTasks = Array.isArray(tasks) && tasks.length
        ? tasks
        : (label || command ? [{ id: "active", label, command, tool: "code" }] : []);
      if (!activeTasks.length) return null;
      const primary = activeTasks[0];
      const count = activeTasks.length;
      const timeStr = Number.isFinite(elapsedSec) ? formatFlowDuration(elapsedSec * 1000) : "";
      const preview = primary.command || primary.detail || primary.label || label || "İşlem çalışıyor";

      return html`<div class="ag-task-dock" role=${statusRole ? "status" : "region"} aria-label="Çalışan görevler">
        <div class="ag-task-dock-head">
          <button type="button" class="ag-task-dock-toggle" aria-expanded=${expanded} onClick=${() => setExpanded((v) => !v)}>
            <span class="ag-task-dock-dot" aria-hidden="true"></span>
            <span class="ag-task-dock-count">${count} görev çalışıyor</span>
            ${timeStr && html`<time class="ag-task-dock-time">${timeStr}</time>`}
            ${metaText && html`<span class="ag-task-dock-meta">${metaText}</span>`}
            <span class="ag-task-dock-spacer"></span>
            <${Icon} n=${expanded ? "chevUp" : "chevDown"} s=${14}/>
          </button>
          ${onOpenFlow && html`<button type="button" class="ag-task-dock-flow" aria-controls=${flowId || undefined} aria-expanded=${flowOpen} onClick=${onOpenFlow}>${flowOpen ? "Akışı gizle" : "Akış"}</button>`}
        </div>
        <div class="ag-task-dock-row">
          <span class="ag-task-dock-prompt" aria-hidden="true">${">_"}</span>
          <code class="ag-task-dock-cmd" title=${preview}>${preview}</code>
          ${onStop && html`<button type="button" class="ag-task-dock-stop" aria-label="Görevi durdur" title="Durdur" disabled=${!!cancelling} onClick=${onStop}><${Icon} n="stop" s=${13}/></button>`}
        </div>
        ${expanded && html`<div class="ag-task-dock-list">
          ${activeTasks.map((task, idx) => html`<div key=${task.id || idx} class="ag-task-dock-item">
            <span class="ag-task-dock-item-ic" aria-hidden="true"><${Icon} n=${iconForTool(task.tool)} s=${13}/></span>
            <span class="ag-task-dock-item-text">${task.label || task.command}</span>
            ${task.detail && task.detail !== task.label && html`<code class="ag-task-dock-item-det">${task.detail}</code>`}
          </div>`)}
        </div>`}
      </div>`;
    }

    return {
      AntigravityFlowFeed,
      FlowStageTelemetry,
      RunningTaskDock,
      classifyStepActor,
      computeModelVelocity,
      formatFlowDuration,
      groupActivityTimeline,
      supportsReasoningModel,
      reasoningEffortsFor,
      REASONING_EFFORT_LABELS
    };
  }

  GitmappAntigravityFlow.classifyStepActor = classifyStepActor;
  GitmappAntigravityFlow.computeModelVelocity = computeModelVelocity;
  GitmappAntigravityFlow.formatFlowDuration = formatFlowDuration;
  GitmappAntigravityFlow.groupActivityTimeline = groupActivityTimeline;
  GitmappAntigravityFlow.supportsReasoningModel = supportsReasoningModel;
  GitmappAntigravityFlow.reasoningEffortsFor = reasoningEffortsFor;
  GitmappAntigravityFlow.REASONING_EFFORT_LABELS = REASONING_EFFORT_LABELS;

  global.GitmappAntigravityFlow = GitmappAntigravityFlow;
})(typeof window !== "undefined" ? window : globalThis);
