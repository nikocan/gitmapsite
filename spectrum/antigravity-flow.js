// Gitmapp v6.75.0 — Antigravity Akış Zaman Çizelgesi, Akıl Yürütme Etiketleri ve Canlı Çalışan Görev Rıhtımı.
// Dış bağımlılık yok; React + htm ile tarayıcıda doğrudan ve Node VM testlerinde çalışır.
(function (global) {
  "use strict";

  const SOL_RE = /^(?:openai\/)?gpt-6\.2-sol$/i;
  const OPENAI_REASON_RE = /^(?:openai\/)?(?:gpt-[5-9]|o[1-9])(?![a-z])/i;
  const GEMINI_REASON_RE = /^(?:google\/)?gemini-(?:2\.5|[3-9])(?![0-9])/i;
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
    return SOL_RE.test(id) || OPENAI_REASON_RE.test(id) || GEMINI_REASON_RE.test(id) || OPEN_REASON_RE.test(id);
  }

  function reasoningEffortsFor(model) {
    if (SOL_RE.test(String(model || "").trim())) {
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
      return html`<div key=${event.id} class="conversation-activity-step ag-flow-step" data-state=${state}>
        <span class=${"ag-flow-step-ic" + (state === "running" ? " is-running" : "")} aria-hidden="true"><${Icon} n=${icon} s=${13}/></span>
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

      return html`<div class="ag-flow-work" data-state=${group.status} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-flow-work-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class=${group.running ? "shimmer" : ""}>${summaryLabel}${countBadge}</span>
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

    function AntigravityReasoningBlock({
      text = "",
      thinking = false,
      durationMs = null,
      elapsedSec = null,
      model = "",
      effort = ""
    }) {
      const hasText = typeof text === "string" && text.trim().length > 0;
      const [userToggled, setUserToggled] = useState(null);
      const open = userToggled !== null ? userToggled : !!thinking;
      if (!hasText && !thinking) return null;

      const ms = Number.isFinite(durationMs)
        ? durationMs
        : (Number.isFinite(elapsedSec) && elapsedSec > 0 ? elapsedSec * 1000 : null);
      const dur = formatFlowDuration(ms);
      const effortLabel = effort && effort !== "default" && REASONING_EFFORT_LABELS[effort] ? REASONING_EFFORT_LABELS[effort] : "";
      const heading = thinking
        ? (dur ? `Akıl yürütülüyor · ${dur}` : "Akıl yürütülüyor…")
        : (dur ? `${dur} akıl yürütüldü` : "Akıl yürütme");

      return html`<div class="ag-reason" data-thinking=${thinking ? "true" : "false"} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-reason-btn" aria-expanded=${open} onClick=${() => setUserToggled(!open)}>
          <span class=${"ag-reason-ic" + (thinking ? " is-running" : "")} aria-hidden="true"><${Icon} n="sparkles" s=${13}/></span>
          <span class=${"ag-reason-title" + (thinking ? " shimmer" : "")}>${heading}</span>
          ${effortLabel && html`<span class="ag-reason-effort">${effortLabel}</span>`}
          ${model && html`<span class="ag-reason-model">${model}</span>`}
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${13}/>
        </button>
        ${open && hasText && html`<div class="ag-reason-body" role="region" aria-label="Akıl yürütme akışı">${text.trim()}</div>`}
      </div>`;
    }

    function AntigravityInlineStatus({
      label = "",
      command = "",
      elapsedSec = null,
      bytes = 0,
      model = "",
      running = true,
      flowId = "",
      flowOpen = false,
      onOpenFlow = null
    }) {
      if (!label && !command) return null;
      const timeStr = Number.isFinite(elapsedSec) && elapsedSec >= 0 ? formatFlowDuration(elapsedSec * 1000) : "";
      const kbStr = bytes > 0 ? (bytes / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " KB" : "";
      const showCmd = command && command !== label;
      return html`<div class="ag-scene-status" role="status" data-running=${running ? "true" : "false"}>
        <div class="ag-scene-status-head">
          <span class=${"ag-scene-dot" + (running ? " is-running" : "")} aria-hidden="true"></span>
          <span class=${"ag-scene-label" + (running ? " shimmer" : "")}>${label || command}</span>
          ${timeStr && html`<time class="ag-scene-time">${timeStr}</time>`}
          ${model && html`<span class="ag-scene-meta">${model}</span>`}
          ${kbStr && html`<span class="ag-scene-meta">${kbStr}</span>`}
          ${onOpenFlow && html`<button type="button" class="ag-scene-flow-btn" aria-controls=${flowId || undefined} aria-expanded=${!!flowOpen} onClick=${onOpenFlow}><span>${flowOpen ? "Akışı gizle" : "Akış"}</span><${Icon} n=${flowOpen ? "chevDown" : "chevRight"} s=${12}/></button>`}
        </div>
        ${showCmd && html`<div class="ag-scene-cmd"><span aria-hidden="true">${">_"}</span><code>${command}</code></div>`}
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
      AntigravityReasoningBlock,
      AntigravityInlineStatus,
      RunningTaskDock,
      formatFlowDuration,
      groupActivityTimeline,
      supportsReasoningModel,
      reasoningEffortsFor,
      REASONING_EFFORT_LABELS
    };
  }

  GitmappAntigravityFlow.formatFlowDuration = formatFlowDuration;
  GitmappAntigravityFlow.groupActivityTimeline = groupActivityTimeline;
  GitmappAntigravityFlow.supportsReasoningModel = supportsReasoningModel;
  GitmappAntigravityFlow.reasoningEffortsFor = reasoningEffortsFor;
  GitmappAntigravityFlow.REASONING_EFFORT_LABELS = REASONING_EFFORT_LABELS;

  global.GitmappAntigravityFlow = GitmappAntigravityFlow;
})(typeof window !== "undefined" ? window : globalThis);
