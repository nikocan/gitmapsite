// Gitmapp v6.82.0 — Antigravity Akış Zaman Çizelgesi, Akıl Yürütme, Mesaj Eylem/Akış Çubuğu,
// Prompt Üstü Akış İzleme Oku ve Canlı Çalışan Görev Rıhtımı.
// Dış bağımlılık yok; React + htm ile tarayıcıda doğrudan ve Node VM testlerinde çalışır.
(function (global) {
  "use strict";

  const SOL_RE = /^(?:openai\/)?gpt-6\.2-sol$/i;
  const OPENAI_REASON_RE = /^(?:openai\/)?(?:gpt-[5-9]|o[1-9])(?![a-z])/i;
  const GEMINI_REASON_RE = /^(?:google\/)?gemini-(?:2\.5|[3-9])(?![0-9])/i;
  const OPEN_REASON_RE = /(?:^|\/)(?:deepseek-r1|qwq)(?:[-.]|$)/i;

  const FEEDBACK_KEY = "gm_msg_feedback_v1";
  const SAVED_MSGS_KEY = "gm_saved_msgs_v1";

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

  function toTimestamp(value) {
    if (value == null || value === "") return null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    const parsed = new Date(value).getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }

  function formatRelativeTime(ts, now) {
    const ms = toTimestamp(ts);
    if (ms == null) return "";
    const ref = Number.isFinite(now) ? now : Date.now();
    const diffSec = Math.max(0, Math.floor((ref - ms) / 1000));
    if (diffSec < 45) return "az önce";
    if (diffSec < 3600) return Math.max(1, Math.round(diffSec / 60)) + " dk önce";
    if (diffSec < 86400) return Math.round(diffSec / 3600) + " sa önce";
    if (diffSec < 86400 * 30) return Math.round(diffSec / 86400) + " gün önce";
    try {
      return new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
    } catch {
      return "";
    }
  }

  function formatCompactAge(ts, now) {
    const ms = toTimestamp(ts);
    if (ms == null) return "";
    const ref = Number.isFinite(now) ? now : Date.now();
    const diffSec = Math.max(0, Math.floor((ref - ms) / 1000));
    if (diffSec < 60) return "şimdi";
    if (diffSec < 3600) return Math.max(1, Math.round(diffSec / 60)) + "dk";
    if (diffSec < 86400) return Math.round(diffSec / 3600) + "sa";
    if (diffSec < 86400 * 30) return Math.round(diffSec / 86400) + "g";
    return Math.round(diffSec / (86400 * 30)) + "ay";
  }

  function formatExactClock(ts) {
    const ms = toTimestamp(ts);
    if (ms == null) return "";
    try {
      return new Date(ms).toLocaleString("tr-TR", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch {
      return "";
    }
  }

  function readStorageJson(key, fallback) {
    try {
      if (typeof localStorage === "undefined") return fallback;
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorageJson(key, value, eventName) {
    try {
      if (typeof localStorage === "undefined") return false;
      localStorage.setItem(key, JSON.stringify(value));
      if (eventName && typeof global.dispatchEvent === "function" && typeof global.CustomEvent === "function") {
        global.dispatchEvent(new global.CustomEvent(eventName, { detail: value }));
      }
      return true;
    } catch {
      return false;
    }
  }

  function readMessageFeedback() {
    return readStorageJson(FEEDBACK_KEY, {});
  }

  function setMessageFeedback(msgKey, vote) {
    if (!msgKey) return {};
    const current = readMessageFeedback();
    const next = { ...current };
    if (!vote || current[msgKey] === vote) delete next[msgKey];
    else next[msgKey] = vote;
    const keys = Object.keys(next);
    if (keys.length > 300) {
      for (const old of keys.slice(0, keys.length - 300)) delete next[old];
    }
    writeStorageJson(FEEDBACK_KEY, next, "gm:msg-feedback-changed");
    return next;
  }

  function readSavedMessages() {
    const list = readStorageJson(SAVED_MSGS_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function toggleSavedMessage(entry) {
    if (!entry || !entry.key) return { saved: false, list: readSavedMessages() };
    const list = readSavedMessages();
    const exists = list.some((item) => item && item.key === entry.key);
    const next = exists
      ? list.filter((item) => item && item.key !== entry.key)
      : [{
          key: entry.key,
          role: entry.role || "assistant",
          text: String(entry.text || "").slice(0, 600),
          scope: entry.scope || "",
          at: toTimestamp(entry.at) || Date.now(),
          savedAt: Date.now()
        }, ...list].slice(0, 120);
    writeStorageJson(SAVED_MSGS_KEY, next, "gm:saved-msgs-changed");
    return { saved: !exists, list: next };
  }

  const WAIT_PHASES = new Set(["ci", "deploy", "watch"]);
  const WAIT_TOOLS = new Set(["checks", "workflow", "run_workflow", "watch"]);
  const SUBAGENT_TOOLS = new Set(["subagent", "agent", "diagnostics", "verifier"]);

  function isWaitStep(event) {
    if (!event || event.kind === "commentary") return false;
    return WAIT_PHASES.has(event.phase) || WAIT_TOOLS.has(event.tool);
  }

  function isSubagentStep(event) {
    if (!event) return false;
    return event.kind === "subagent" || SUBAGENT_TOOLS.has(event.tool);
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
      if (isSubagentStep(ev)) {
        flushWork();
        groups.push({
          type: "subagent",
          id: ev.id || "sub-" + groups.length,
          event: ev,
          status: ev.status === "running" && !running ? (opts?.stopped ? "cancelled" : "completed") : (ev.status || "completed"),
          durationMs: stepDuration(ev, now, running)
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
    reasoning: "brain",
    think: "brain",
    generation: "code",
    repository: "gitmappAgent",
    list: "folder",
    read: "file",
    grep: "search",
    edit: "edit",
    write: "file",
    run_script: "terminal",
    run_workflow: "play",
    workflow: "play",
    checks: "shield",
    watch: "clock",
    code: "code",
    check: "shield",
    validation: "shield",
    save: "branch",
    git: "branch",
    github: "github",
    connector: "plug",
    design: "palette",
    search: "search",
    subagent: "globe",
    agent: "globe",
    chat: "sparkles"
  };

  function iconForTool(tool) {
    return ICON_MAP[tool] || "plug";
  }

  function isCommandTask(task) {
    if (!task) return false;
    if (task.tool === "run_script" || task.tool === "terminal" || task.tool === "checks" || task.tool === "workflow") return true;
    const cmd = String(task.command || "");
    return /^(?:node|npm|python|python3|git|gh|sleep|curl|bash|sh|rg)\b/.test(cmd.trim());
  }

  function GitmappAntigravityFlow({ React, html, Icon }) {
    const { useState, useEffect, useMemo } = React;

    function AntigravityDots({ running = true, size = "sm", label = "" }) {
      return html`<span
        class=${"ag-dots-grid ag-dots-" + size + (running ? " is-running" : "")}
        role=${label ? "img" : undefined}
        aria-label=${label || undefined}
        aria-hidden=${label ? undefined : "true"}
      ><i></i><i></i><i></i><i></i></span>`;
    }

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

    function SubagentRow({ group, running, pending, stopped, now }) {
      const [open, setOpen] = useState(false);
      const ev = group.event;
      const dur = formatFlowDuration(group.durationMs);
      const hasDetail = !!(ev.detail || ev.meta?.summary);
      return html`<div class="ag-flow-subagent" data-state=${group.status} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-flow-subagent-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class="ag-flow-subagent-ic" aria-hidden="true">
            ${group.status === "running" ? html`<${AntigravityDots} running=${true} size="xs"/>` : html`<${Icon} n=${iconForTool(ev.tool || "subagent")} s=${13}/>`}
          </span>
          <span class=${"ag-flow-subagent-label" + (group.status === "running" ? " shimmer" : "")}>${ev.text || "Alt ajan adımı"}</span>
          ${dur && html`<time class="ag-flow-wait-time">${dur}</time>`}
          <span class="ag-flow-chev" aria-hidden="true"><${Icon} n="chevRight" s=${13}/></span>
        </button>
        ${open && html`<div class="ag-flow-work-list">
          ${hasDetail ? html`<div class="ag-flow-step" data-state=${group.status}><span class="ag-flow-step-text">${ev.meta?.summary || ev.detail}</span></div>` : html`<${StepRow} event=${ev} running=${running} pending=${pending} stopped=${stopped} now=${now}/>`}
        </div>`}
      </div>`;
    }

    function WorkGroup({ group, running, pending, stopped, now, defaultOpen }) {
      const [open, setOpen] = useState(!!defaultOpen || group.status === "failed");
      const dur = formatFlowDuration(group.durationMs);
      const count = group.steps.length;
      const isReasoning = group.steps.every((s) => s.tool === "reasoning" || s.tool === "think" || s.kind === "reasoning");
      const summaryLabel = group.running
        ? (dur ? `${dur} ${isReasoning ? "düşünülüyor" : "çalışılıyor"}` : (isReasoning ? "Düşünülüyor" : "Çalışılıyor"))
        : group.status === "failed"
          ? (dur ? `${dur} · sorun bulundu` : "Adımda sorun bulundu")
          : group.status === "cancelled"
            ? (dur ? `${dur} · durduruldu` : "Durduruldu")
            : (dur ? `${dur} ${isReasoning ? "düşünüldü" : "çalışıldı"}` : `${count} adım tamamlandı`);
      const countBadge = count > 1 && !dur ? "" : count > 2 ? ` · ${count} adım` : "";

      return html`<div class="ag-flow-work" data-state=${group.status} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-flow-work-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          ${group.running && html`<${AntigravityDots} running=${true} size="xs"/>`}
          <span class=${group.running ? "shimmer" : ""}>${summaryLabel}${countBadge}</span>
          <span class="ag-flow-chev" aria-hidden="true"><${Icon} n="chevRight" s=${13}/></span>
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
      return html`<div class="ag-flow-wait" data-state=${group.status} data-open=${open ? "true" : "false"}>
        <button type="button" class="ag-flow-wait-btn" aria-expanded=${open} onClick=${() => setOpen((v) => !v)}>
          <span class=${group.status === "running" ? "shimmer" : ""}>${label}</span>
          ${dur && html`<time class="ag-flow-wait-time">${dur}</time>`}
          <span class="ag-flow-chev" aria-hidden="true"><${Icon} n="chevRight" s=${13}/></span>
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
          if (group.type === "subagent") {
            return html`<${SubagentRow} key=${group.id} group=${group} running=${running} pending=${pending} stopped=${stopped} now=${now}/>`;
          }
          if (group.type === "wait") {
            return html`<${WaitRow} key=${group.id} group=${group} running=${running} pending=${pending} stopped=${stopped} now=${now}/>`;
          }
          return html`<${WorkGroup} key=${group.id} group=${group} running=${running} pending=${pending} stopped=${stopped} now=${now} defaultOpen=${group.running && groups.at(-1) === group}/>`;
        })}
      </div>`;
    }

    function ChangedFilesCard({
      filesCount = 1,
      additions = 0,
      deletions = 0,
      label = "",
      onReview = null,
      onPreview = null,
      onDesign = null
    }) {
      const title = label || (filesCount > 1 ? `${filesCount} dosya değişti` : "1 dosya değişti");
      return html`<div class="ag-diff-card" role="region" aria-label="Değişiklik özeti">
        <button type="button" class="ag-diff-summary" onClick=${onReview || onPreview} disabled=${!onReview && !onPreview}>
          <span class="ag-diff-title">${title}</span>
          ${(additions > 0 || deletions > 0) && html`<span class="ag-diff-stats" aria-label=${`${additions} satır eklendi, ${deletions} satır silindi`}>
            ${additions > 0 && html`<span class="ag-diff-add">+${additions}</span>`}
            ${deletions > 0 && html`<span class="ag-diff-del">-${deletions}</span>`}
          </span>`}
          <span class="ag-diff-chev" aria-hidden="true"><${Icon} n="chevRight" s=${13}/></span>
        </button>
        <div class="ag-diff-actions">
          ${onPreview && html`<button type="button" class="ag-diff-btn" onClick=${onPreview}><${Icon} n="eye" s=${13}/><span>Önizleme</span></button>`}
          ${onDesign && html`<button type="button" class="ag-diff-btn" onClick=${onDesign}><${Icon} n="palette" s=${13}/><span>Tasarım</span></button>`}
          ${onReview && html`<button type="button" class="ag-diff-btn is-primary" onClick=${onReview}><${Icon} n="file" s=${13}/><span>İncele</span></button>`}
        </div>
      </div>`;
    }

    function MessageMetaBar({
      role = "assistant",
      msgKey = "",
      text = "",
      timestamp = null,
      scope = "",
      model = "",
      durationMs = null,
      credits = null,
      onCopy = null,
      onRevert = null,
      onFeedback = null,
      onBookmark = null,
      toast = null
    }) {
      const [copied, setCopied] = useState(false);
      const [vote, setVote] = useState(() => (msgKey ? readMessageFeedback()[msgKey] || null : null));
      const [saved, setSaved] = useState(() => (msgKey ? readSavedMessages().some((x) => x.key === msgKey) : false));
      const [now, setNow] = useState(() => Date.now());

      useEffect(() => {
        if (!timestamp) return;
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(timer);
      }, [timestamp]);

      useEffect(() => {
        if (!msgKey) return;
        const syncVote = () => setVote(readMessageFeedback()[msgKey] || null);
        const syncSaved = () => setSaved(readSavedMessages().some((x) => x.key === msgKey));
        if (typeof global.addEventListener !== "function") return;
        global.addEventListener("gm:msg-feedback-changed", syncVote);
        global.addEventListener("gm:saved-msgs-changed", syncSaved);
        return () => {
          global.removeEventListener("gm:msg-feedback-changed", syncVote);
          global.removeEventListener("gm:saved-msgs-changed", syncSaved);
        };
      }, [msgKey]);

      const relTime = formatRelativeTime(timestamp, now);
      const exactTime = formatExactClock(timestamp);
      const durText = formatFlowDuration(durationMs);

      const handleCopy = () => {
        if (!text) return;
        if (onCopy) {
          onCopy(text);
        } else if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
          toast && toast("Kopyalandı");
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      };

      const handleVote = (nextVote) => {
        const applied = vote === nextVote ? null : nextVote;
        if (msgKey) setMessageFeedback(msgKey, nextVote);
        setVote(applied);
        onFeedback && onFeedback(applied);
        if (toast) {
          toast(applied === "up" ? "Yanıt beğenildi" : applied === "down" ? "Geri bildirim kaydedildi" : "Değerlendirme kaldırıldı");
        }
      };

      const handleBookmark = () => {
        const res = msgKey
          ? toggleSavedMessage({ key: msgKey, role, text, scope, at: timestamp })
          : { saved: !saved };
        setSaved(res.saved);
        onBookmark && onBookmark(res.saved);
        toast && toast(res.saved ? "Mesaj saklandı" : "Saklananlardan kaldırıldı");
      };

      if (role === "user") {
        return html`<div class="ag-msg-meta is-user" role="group" aria-label="Mesaj bilgileri ve işlemleri">
          ${relTime && html`<time class="ag-msg-time" dateTime=${new Date(toTimestamp(timestamp)).toISOString()} title=${exactTime}>${relTime}</time>`}
          <button type="button" class=${"ag-msg-act" + (copied ? " is-active" : "")} aria-label="Mesajı kopyala" title=${copied ? "Kopyalandı" : "Kopyala"} onClick=${handleCopy}>
            <${Icon} n=${copied ? "check" : "copy"} s=${14}/>
          </button>
          ${onRevert && html`<button type="button" class="ag-msg-act" aria-label="İstemi düzenle veya yeniden gönder" title="İstemi düzenle / tekrarla" onClick=${onRevert}>
            <${Icon} n="undo" s=${14}/>
          </button>`}
          <button type="button" class=${"ag-msg-act" + (saved ? " is-saved" : "")} aria-label=${saved ? "Saklananlardan kaldır" : "Mesajı sakla"} title=${saved ? "Saklandı" : "Sakla"} aria-pressed=${saved} onClick=${handleBookmark}>
            <${Icon} n=${saved ? "bookmarkOn" : "bookmark"} s=${14}/>
          </button>
        </div>`;
      }

      const flowBits = [
        durText || "",
        model || "",
        Number.isFinite(credits) && credits > 0 ? `${credits} kr` : ""
      ].filter(Boolean);

      return html`<div class="ag-msg-meta is-assistant" role="group" aria-label="Yanıt değerlendirme ve akış bilgileri">
        <div class="ag-msg-acts">
          <button type="button" class=${"ag-msg-act" + (copied ? " is-active" : "")} aria-label="Yanıtı kopyala" title=${copied ? "Kopyalandı" : "Kopyala"} onClick=${handleCopy}>
            <${Icon} n=${copied ? "check" : "copy"} s=${14}/>
          </button>
          <button type="button" class=${"ag-msg-act" + (vote === "up" ? " is-liked" : "")} aria-label="Yanıtı beğen" title="Beğen" aria-pressed=${vote === "up"} onClick=${() => handleVote("up")}>
            <${Icon} n="thumbsUp" s=${14}/>
          </button>
          <button type="button" class=${"ag-msg-act" + (vote === "down" ? " is-disliked" : "")} aria-label="Yanıtı beğenme" title="Beğenme" aria-pressed=${vote === "down"} onClick=${() => handleVote("down")}>
            <${Icon} n="thumbsDown" s=${14}/>
          </button>
          <button type="button" class=${"ag-msg-act" + (saved ? " is-saved" : "")} aria-label=${saved ? "Saklananlardan kaldır" : "Yanıtı sakla"} title=${saved ? "Saklandı" : "Sakla"} aria-pressed=${saved} onClick=${handleBookmark}>
            <${Icon} n=${saved ? "bookmarkOn" : "bookmark"} s=${14}/>
          </button>
        </div>
        ${(relTime || flowBits.length > 0) && html`<div class="ag-msg-info">
          ${relTime && html`<time class="ag-msg-time" dateTime=${new Date(toTimestamp(timestamp)).toISOString()} title=${exactTime}>${relTime}</time>`}
          ${flowBits.map((bit, idx) => html`<span key=${idx} class="ag-msg-info-item"><span class="ag-msg-sep" aria-hidden="true">·</span><span>${bit}</span></span>`)}
        </div>`}
      </div>`;
    }

    function ScrollToBottomGuide({
      visible = false,
      streaming = false,
      onClick = null,
      className = ""
    }) {
      if (!visible) return null;
      const label = streaming ? "Canlı akışı izle · En alta in" : "En alta in";
      return html`<div class=${"ag-scroll-guide-wrap" + (className ? " " + className : "")}>
        <button
          type="button"
          class=${"gm-scroll-down ag-scroll-guide" + (streaming ? " is-streaming" : "")}
          aria-label=${label}
          title=${label}
          onClick=${onClick}
        >
          ${streaming && html`<span class="ag-scroll-live-dot" aria-hidden="true"></span>`}
          <${Icon} n="arrowDown" s=${16} w=${2}/>
        </button>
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
      const [collapsed, setCollapsed] = useState(false);
      const activeTasks = Array.isArray(tasks) && tasks.length
        ? tasks
        : (label || command ? [{ id: "active", label, command, tool: "code" }] : []);
      if (!activeTasks.length) return null;
      const count = activeTasks.length;
      const timeStr = Number.isFinite(elapsedSec) ? formatFlowDuration(elapsedSec * 1000) : "";
      const expanded = !collapsed;
      const heading = count === 1 ? "1 görev çalışıyor" : `${count} görev çalışıyor`;

      return html`<div class=${"ag-task-dock" + (collapsed ? " is-collapsed" : "")} role=${statusRole ? "status" : "region"} aria-label="Çalışan görevler">
        <div class="ag-task-dock-head">
          <button type="button" class="ag-task-dock-toggle" aria-expanded=${expanded} onClick=${() => setCollapsed((v) => !v)}>
            <span class="ag-task-dock-count">${heading}</span>
            ${timeStr && html`<time class="ag-task-dock-time">${timeStr}</time>`}
            ${metaText && html`<span class="ag-task-dock-meta">${metaText}</span>`}
            <span class="ag-task-dock-spacer"></span>
            <span class="ag-task-dock-chev" aria-hidden="true"><${Icon} n=${expanded ? "chevDown" : "chevUp"} s=${14}/></span>
          </button>
          ${onOpenFlow && html`<button type="button" class="ag-task-dock-flow" aria-controls=${flowId || undefined} aria-expanded=${flowOpen} onClick=${onOpenFlow}>${flowOpen ? "Akışı gizle" : "Akış"}</button>`}
        </div>
        ${expanded && html`<div class="ag-task-dock-rows">
          ${activeTasks.map((task, idx) => {
            const cmdMode = isCommandTask(task);
            const rowText = task.command || task.detail || task.label || label || "İşlem çalışıyor";
            return html`<div key=${task.id || idx} class="ag-task-dock-row">
              <span class="ag-task-dock-lead" aria-hidden="true">
                ${cmdMode
                  ? html`<span class="ag-task-dock-prompt">${">_"}</span>`
                  : html`<${AntigravityDots} running=${true} size="sm"/>`}
              </span>
              ${cmdMode
                ? html`<code class="ag-task-dock-cmd" title=${rowText}>${rowText}</code>`
                : html`<span class="ag-task-dock-label" title=${rowText}>${rowText}</span>`}
              ${onStop && html`<button type="button" class="ag-task-dock-stop" aria-label="Görevi durdur" title="Durdur" disabled=${!!cancelling} onClick=${() => onStop(task)}>
                <span class="ag-stop-ring" aria-hidden="true"><${Icon} n="stop" s=${10}/></span>
              </button>`}
            </div>`;
          })}
        </div>`}
      </div>`;
    }

    return {
      AntigravityDots,
      AntigravityFlowFeed,
      ChangedFilesCard,
      MessageMetaBar,
      ScrollToBottomGuide,
      RunningTaskDock,
      formatFlowDuration,
      formatRelativeTime,
      formatCompactAge,
      formatExactClock,
      groupActivityTimeline,
      supportsReasoningModel,
      reasoningEffortsFor,
      REASONING_EFFORT_LABELS,
      readMessageFeedback,
      setMessageFeedback,
      readSavedMessages,
      toggleSavedMessage
    };
  }

  GitmappAntigravityFlow.formatFlowDuration = formatFlowDuration;
  GitmappAntigravityFlow.formatRelativeTime = formatRelativeTime;
  GitmappAntigravityFlow.formatCompactAge = formatCompactAge;
  GitmappAntigravityFlow.formatExactClock = formatExactClock;
  GitmappAntigravityFlow.groupActivityTimeline = groupActivityTimeline;
  GitmappAntigravityFlow.supportsReasoningModel = supportsReasoningModel;
  GitmappAntigravityFlow.reasoningEffortsFor = reasoningEffortsFor;
  GitmappAntigravityFlow.REASONING_EFFORT_LABELS = REASONING_EFFORT_LABELS;
  GitmappAntigravityFlow.readMessageFeedback = readMessageFeedback;
  GitmappAntigravityFlow.setMessageFeedback = setMessageFeedback;
  GitmappAntigravityFlow.readSavedMessages = readSavedMessages;
  GitmappAntigravityFlow.toggleSavedMessage = toggleSavedMessage;

  global.GitmappAntigravityFlow = GitmappAntigravityFlow;
})(typeof window !== "undefined" ? window : globalThis);
