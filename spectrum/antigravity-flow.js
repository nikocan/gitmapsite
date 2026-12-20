// Gitmapp v6.75.0 — Antigravity Akış Zaman Çizelgesi, Akıl Yürütme Etiketleri ve Canlı Çalışan Görev Rıhtımı.
// Dış bağımlılık yok; React + htm ile tarayıcıda doğrudan ve Node VM testlerinde çalışır.
(function (global) {
  "use strict";

  const SOL_RE = /^(?:openai\/)?gpt-6\.2-sol$/i;
  const CARBON_RE = /^(?:(?:google|antigravity)\/)?(?:gemini-4-(?:carbon|neon)(?:[-.]|$)|neon-orchestrator$)/i;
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

  const QUEUE_MODE_LABELS = Object.freeze({
    build: "",
    chat: "Sohbet",
    plan: "Planla",
    design: "Tasarım",
    agent: "Ajan",
    task: "Görev",
    fleet: "Yönlendirme",
    synth: "Sentez"
  });

  function makeQueueId() {
    try {
      if (global.crypto && typeof global.crypto.randomUUID === "function") {
        return "q_" + global.crypto.randomUUID().slice(0, 12);
      }
    } catch {}
    return "q_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function normalizeQueueAttachments(rawAtts) {
    if (!Array.isArray(rawAtts)) return [];
    const out = [];
    for (const a of rawAtts.slice(0, 6)) {
      if (!a || typeof a !== "object") continue;
      const kind = a.kind === "file" ? "file" : "img";
      const thumb = typeof a.thumb === "string" ? a.thumb : (typeof a.small === "string" ? a.small : "");
      const item = {
        id: String(a.id || makeQueueId()),
        kind,
        name: String(a.name || (kind === "img" ? "Görsel" : "Dosya")).slice(0, 120)
      };
      if (thumb) item.thumb = thumb;
      if (typeof a.role === "string" && a.role) item.role = a.role;
      if (typeof a.small === "string" && a.small) item.small = a.small;
      if (typeof a.full === "string" && a.full) item.full = a.full;
      if (typeof a.data === "string" && a.data) item.data = a.data;
      if (typeof a.text === "string" && a.text) item.text = a.text;
      if (Array.isArray(a.pal)) item.pal = a.pal.slice(0, 8);
      out.push(item);
    }
    return out;
  }

  function normalizeQueueItem(raw) {
    if (typeof raw === "string") {
      const text = raw.trim();
      if (!text) return null;
      return {
        id: makeQueueId(),
        text,
        mode: "build",
        attachments: [],
        quote: "",
        target: null,
        meta: null,
        createdAt: Date.now()
      };
    }
    if (!raw || typeof raw !== "object") return null;
    const text = String(raw.text || "").trim();
    const attachments = normalizeQueueAttachments(raw.attachments);
    const quote = typeof raw.quote === "string" ? raw.quote.trim().slice(0, 1000) : "";
    if (!text && !attachments.length && !quote) return null;
    const mode = typeof raw.mode === "string" && Object.hasOwn(QUEUE_MODE_LABELS, raw.mode) ? raw.mode : "build";
    return {
      id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : makeQueueId(),
      text,
      mode,
      attachments,
      quote,
      target: raw.target && typeof raw.target === "object" ? raw.target : null,
      meta: raw.meta && typeof raw.meta === "object" ? raw.meta : null,
      createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now()
    };
  }

  function normalizeQueueList(rawList, maxItems = 10) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    const limit = Math.max(1, Number(maxItems) || 10);
    for (const entry of rawList) {
      const item = normalizeQueueItem(entry);
      if (!item) continue;
      if (seen.has(item.id)) item.id = makeQueueId();
      seen.add(item.id);
      out.push(item);
      if (out.length >= limit) break;
    }
    return out;
  }

  function serializeQueueForStorage(list) {
    const items = normalizeQueueList(list, 10);
    return items.map((item) => ({
      id: item.id,
      text: item.text.slice(0, 6000),
      mode: item.mode,
      quote: item.quote ? item.quote.slice(0, 600) : "",
      target: item.target || null,
      meta: item.meta || null,
      createdAt: item.createdAt,
      attachments: (item.attachments || []).map((a) => {
        const slim = { id: a.id, kind: a.kind, name: a.name };
        if (a.role) slim.role = a.role;
        if (a.pal) slim.pal = a.pal;
        if (a.thumb && a.thumb.length <= 28000) slim.thumb = a.thumb;
        if (a.small && a.small.length <= 65000) slim.small = a.small;
        if (a.data && a.data.length <= 65000) slim.data = a.data;
        if (a.text && a.text.length <= 12000) slim.text = a.text;
        return slim;
      })
    }));
  }

  function enqueueItem(list, rawItem, maxItems = 10) {
    const current = normalizeQueueList(list, maxItems);
    const next = normalizeQueueItem(rawItem);
    if (!next) return current;
    const limit = Math.max(1, Number(maxItems) || 10);
    return [...current, next].slice(-limit);
  }

  function updateQueueItem(list, id, patch) {
    const current = normalizeQueueList(list, 20);
    return current.map((item) => {
      if (item.id !== id) return item;
      const merged = normalizeQueueItem({ ...item, ...(patch || {}), id: item.id });
      return merged || item;
    });
  }

  function removeQueueItem(list, id) {
    const current = normalizeQueueList(list, 20);
    return current.filter((item) => item.id !== id);
  }

  function promoteQueueItem(list, id) {
    const current = normalizeQueueList(list, 20);
    const idx = current.findIndex((item) => item.id === id);
    if (idx <= 0) return current;
    return [current[idx], ...current.slice(0, idx), ...current.slice(idx + 1)];
  }

  function reorderQueueItem(list, id, delta) {
    const current = normalizeQueueList(list, 20);
    const idx = current.findIndex((item) => item.id === id);
    if (idx < 0) return current;
    const target = Math.max(0, Math.min(current.length - 1, idx + (delta < 0 ? -1 : 1)));
    if (target === idx) return current;
    const copy = [...current];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    return copy;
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

    function extractSiteBadge(event) {
      const candidates = [event?.url, event?.meta?.url, event?.meta?.domain, event?.detail, event?.text];
      for (const raw of candidates) {
        const s = String(raw || "");
        const m = s.match(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,24})/i) || s.match(/\b((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|io|app|dev|ai|tr|co|edu|gov)(?:\.[a-z]{2})?)\b/i);
        if (!m) continue;
        const host = m[1].replace(/^www\./i, "").toLowerCase();
        if (!host || /\.(?:js|ts|css|html|json|md|svg|png|jpg|webp|mjs)$/i.test(host)) continue;
        return {
          host,
          faviconUrl: "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(host) + "&sz=32"
        };
      }
      return null;
    }

    function StepRow({ event, running, pending, stopped, now }) {
      const interrupted = event.status === "running" && !running;
      const state = interrupted ? (stopped ? "cancelled" : "waiting") : event.status;
      const icon = state === "failed" ? "alert" : state === "cancelled" ? "stop" : state === "waiting" ? "clock" : iconForTool(event.tool);
      const dur = formatFlowDuration(stepDuration(event, now, running));
      const showDetail = event.detail && !String(event.text || "").includes(event.detail);
      const actor = classifyStepActor(event);
      const siteBadge = extractSiteBadge(event);
      const animCls = event.tool === "search" || /araştır|web|tarama/i.test(event.text || "") ? "is-searching" : /düşün|plan/i.test(event.text || "") ? "is-thinking" : "is-working";
      return html`<div key=${event.id} class="conversation-activity-step ag-flow-step" data-state=${state} data-actor=${actor.id}>
        <span class=${"ag-flow-step-ic gm-step-anim-ic" + (state === "running" ? " is-running " + animCls : "")} aria-hidden="true"><${Icon} n=${icon} s=${13}/></span>
        <em class=${"ag-step-actor is-" + actor.id}>${actor.label}</em>
        ${siteBadge && html`<span class="ag-web-site-badge" title=${siteBadge.host}><img src=${siteBadge.faviconUrl} alt="" width="14" height="14" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError=${(e) => { e.currentTarget.style.display = "none"; }}/><span>${siteBadge.host}</span></span>`}
        <span class=${"ag-flow-step-text" + (state === "running" ? " shimmer gm-shimmer-text" : "")}>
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
      orchestration = null,
      onOpenWorkspace = null,
      showModel = false
    }) {
      const vel = useMemo(() => computeModelVelocity(speed, elapsedSec), [speed?.chars, speed?.tokens, speed?.ttftMs, speed?.streamMs, elapsedSec]);
      const wsRepo = workspace?.repo || "";
      const wsBranch = workspace?.branch || (wsRepo ? "main" : "");
      const wsTitle = workspace?.title || "";
      const repoExtra = Math.max(0, Number(workspace?.repoCount || workspace?.selectedRepos?.length || 0) - 1);
      const wsLabel = wsRepo
        ? `GitHub · ${wsRepo}${wsBranch ? " · " + wsBranch : ""}${repoExtra > 0 ? " (+" + repoExtra + " depo)" : ""}`
        : workspace?.isCloud
          ? `Gitmapp Bulut · ${wsTitle || "Proje"}`
          : wsTitle
            ? `Yerel Taslak · ${wsTitle}`
            : "Yerel Stüdyo Taslağı";
      const wsIcon = wsRepo ? "github" : workspace?.isCloud ? "cloud" : "folder";
      const routeInfo = workspace?.repoRouting || null;
      const routeMethodLabel = routeInfo?.method === "gemini-vision"
        ? "Görsel algılama · "
        : routeInfo?.method === "gemini-voice"
          ? "Sesli algılama · "
          : "";
      const orchLabel = showModel ? (workspace?.orchestrationEngine || "") : "";

      const agentDuty = mode === "patch"
        ? `Cerrahi Yama${skillCount ? " · " + skillCount + " beceri" : ""}`
        : `Bağlam & Doğrulama${skillCount ? " · " + skillCount + " beceri" : ""}`;

      return html`<div class="ag-stage-telemetry" role="group" aria-label=${showModel ? "Antigravity çalışma yeri, ajan ve dil modeli hızı" : "Çalışma yeri ve yürütme durumu"}>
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
        ${orchLabel && html`
          <span class="ag-tele-chip" title=${routeInfo?.reason || orchLabel}>
            <${Icon} n="sparkles" s=${11}/>
            <span>${routeMethodLabel}${orchLabel}</span>
          </span>
        `}
        ${showModel && modelName && html`
          <span class=${"ag-tele-chip is-model" + (running ? " is-streaming" : "")} title="Üretimi gerçekleştiren motor ve canlı akış hızı">
            <${Icon} n="sparkles" s=${12}/>
            <b>Üretim Motoru:</b>
            <span>${modelName}${effortLabel ? " · " + effortLabel : ""}</span>
            ${vel.tokPerSec > 0 && html`<em class=${"ag-speed-pill tier-" + vel.tier}>⚡ ${vel.tokPerSec} tok/sn${vel.ttftSec !== null ? ` · ${vel.ttftSec} sn` : ""}</em>`}
          </span>
        `}
        ${showModel && orchestration && html`
          <span class="ag-tele-chip is-orch" title=${orchestration.reason || "Planlama ve yürütme dengesi"}>
            <span class="ag-tele-dot" aria-hidden="true"></span>
            <b>Orkestra:</b>
            <span>${orchestration.badge || "Plan → Yürütme"}</span>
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

    function QueuedMessagesDock({
      items = [],
      busy = false,
      paused = false,
      pauseReason = "",
      title = "Sıradaki Mesajlar",
      hint = "",
      onSendNow = null,
      onEdit = null,
      onLoadToComposer = null,
      onRemove = null,
      onMove = null,
      onTogglePause = null,
      onClear = null
    }) {
      const list = useMemo(() => normalizeQueueList(items, 10), [items]);
      const [collapsed, setCollapsed] = useState(false);
      const [editingId, setEditingId] = useState(null);
      const [draft, setDraft] = useState("");

      useEffect(() => {
        if (editingId && !list.some((item) => item.id === editingId)) {
          setEditingId(null);
          setDraft("");
        }
      }, [editingId, list]);

      if (!list.length) return null;

      const statusText = paused
        ? (pauseReason || "Sıra duraklatıldı · devam etmek için başlat")
        : (hint || (busy ? "Ajan çalışmayı bitirince gönderilir" : "Birazdan otomatik gönderiliyor"));

      const beginEdit = (item) => {
        setCollapsed(false);
        setEditingId(item.id);
        setDraft(item.text || "");
      };

      const cancelEdit = () => {
        setEditingId(null);
        setDraft("");
      };

      const commitEdit = (item) => {
        const nextText = String(draft || "").trim();
        if (!nextText && !(item.attachments && item.attachments.length) && !item.quote) return;
        onEdit && onEdit(item.id, nextText);
        setEditingId(null);
        setDraft("");
      };

      return html`<section class=${"ag-queue-dock" + (paused ? " is-paused" : "") + (collapsed ? " is-collapsed" : "")} aria-label=${title}>
        <div class="ag-queue-head">
          <button type="button" class="ag-queue-head-toggle" aria-expanded=${!collapsed} onClick=${() => setCollapsed((v) => !v)}>
            <span class="ag-queue-title">${title}</span>
            <span class="ag-queue-badge" aria-label=${list.length + " bekleyen mesaj"}>${list.length}</span>
            <span class="ag-queue-hint">${statusText}</span>
            <span class="ag-queue-spacer"></span>
            <${Icon} n=${collapsed ? "chevUp" : "chevDown"} s=${14}/>
          </button>
          ${onTogglePause && html`<button type="button" class=${"ag-queue-head-btn" + (paused ? " is-resume" : "")} aria-label=${paused ? "Sırayı sürdür" : "Sırayı duraklat"} title=${paused ? "Sırayı sürdür" : "Sırayı duraklat"} onClick=${onTogglePause}>
            <${Icon} n=${paused ? "play" : "pause"} s=${12}/>
            <span>${paused ? "Devam et" : "Duraklat"}</span>
          </button>`}
          ${onClear && list.length > 1 && html`<button type="button" class="ag-queue-head-btn ag-queue-clear" aria-label="Tüm sırayı temizle" title="Tüm sırayı temizle" onClick=${onClear}>
            <span>Temizle</span>
          </button>`}
        </div>
        ${!collapsed && html`<div class="ag-queue-list" role="list">
          ${list.map((item, idx) => {
            const isEditing = editingId === item.id;
            const modeTag = QUEUE_MODE_LABELS[item.mode] || "";
            const imgs = (item.attachments || []).filter((a) => a.kind !== "file");
            const files = (item.attachments || []).filter((a) => a.kind === "file");
            const previewText = item.text || (imgs.length ? "Ekli görsel" : files.length ? files[0].name : item.quote || "Sıradaki istek");

            return html`<div key=${item.id} class=${"ag-queue-item" + (isEditing ? " is-editing" : "")} role="listitem">
              ${isEditing ? html`<div class="ag-queue-edit-wrap">
                <textarea
                  class="ag-queue-edit-input"
                  rows="2"
                  aria-label="Sıradaki mesajı düzenle"
                  value=${draft}
                  onInput=${(e) => setDraft(e.target.value)}
                  onKeyDown=${(e) => {
                    if (e.key === "Escape") { e.preventDefault(); cancelEdit(); }
                    else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing) { e.preventDefault(); commitEdit(item); }
                  }}
                ></textarea>
                <div class="ag-queue-edit-bar">
                  <button type="button" class="ag-queue-pill-btn primary" onClick=${() => commitEdit(item)}>Kaydet</button>
                  <button type="button" class="ag-queue-pill-btn" onClick=${cancelEdit}>Vazgeç</button>
                  ${onLoadToComposer && html`<button type="button" class="ag-queue-pill-btn" onClick=${() => { cancelEdit(); onLoadToComposer(item); }}>İstem kutusuna al</button>`}
                </div>
              </div>` : html`
                <div class="ag-queue-item-main" onClick=${() => onEdit && beginEdit(item)} title=${previewText}>
                  ${(imgs.length > 0 || files.length > 0) && html`<div class="ag-queue-thumbs" aria-label="Ekler">
                    ${imgs.slice(0, 3).map((img, j) => html`<span key=${img.id || j} class="ag-queue-thumb" title=${img.name || "Görsel"}>
                      ${img.thumb ? html`<img src=${img.thumb} alt=${img.name || "Ekli görsel"}/>` : html`<${Icon} n="image" s=${13}/>`}
                    </span>`)}
                    ${files.slice(0, 2).map((f, j) => html`<span key=${f.id || j} class="ag-queue-thumb is-file" title=${f.name || "Dosya"}>
                      <${Icon} n="file" s=${13}/>
                    </span>`)}
                    ${(imgs.length + files.length) > 5 && html`<span class="ag-queue-thumb-more">+${imgs.length + files.length - 5}</span>`}
                  </div>`}
                  <div class="ag-queue-copy">
                    ${(modeTag || item.quote) && html`<span class="ag-queue-tags">
                      ${modeTag && html`<span class="ag-queue-mode">${modeTag}</span>`}
                      ${item.quote && html`<span class="ag-queue-quote-tag">Alıntı</span>`}
                    </span>`}
                    <span class="ag-queue-text">${previewText}</span>
                  </div>
                </div>
                <div class="ag-queue-actions" role="group" aria-label="Sıradaki mesaj işlemleri">
                  ${onMove && list.length > 1 && idx > 0 && html`<button type="button" class="ag-queue-act" aria-label="Üste taşı" title="Sırada üste taşı" onClick=${() => onMove(item.id, -1)}><${Icon} n="arrowUp" s=${14}/></button>`}
                  ${onSendNow && html`<button type="button" class="ag-queue-act is-send" aria-label=${busy ? "Mevcut işi durdurup hemen gönder" : "Hemen gönder"} title=${busy ? "Öne al ve hemen gönder" : "Hemen gönder"} onClick=${() => onSendNow(item)}><${Icon} n="arrowRight" s=${15}/></button>`}
                  ${onEdit && html`<button type="button" class="ag-queue-act" aria-label="Sıradaki mesajı düzenle" title="Düzenle" onClick=${() => beginEdit(item)}><${Icon} n="pen" s=${14}/></button>`}
                  ${onRemove && html`<button type="button" class="ag-queue-act is-del" aria-label="Sıradan sil" title="Sil" onClick=${() => onRemove(item.id)}><${Icon} n="trash" s=${14}/></button>`}
                </div>
              `}
            </div>`;
          })}
        </div>`}
      </section>`;
    }

    return {
      AntigravityFlowFeed,
      FlowStageTelemetry,
      RunningTaskDock,
      QueuedMessagesDock,
      classifyStepActor,
      computeModelVelocity,
      formatFlowDuration,
      groupActivityTimeline,
      supportsReasoningModel,
      reasoningEffortsFor,
      REASONING_EFFORT_LABELS,
      QUEUE_MODE_LABELS,
      normalizeQueueItem,
      normalizeQueueList,
      serializeQueueForStorage,
      enqueueItem,
      updateQueueItem,
      removeQueueItem,
      promoteQueueItem,
      reorderQueueItem
    };
  }

  GitmappAntigravityFlow.classifyStepActor = classifyStepActor;
  GitmappAntigravityFlow.computeModelVelocity = computeModelVelocity;
  GitmappAntigravityFlow.formatFlowDuration = formatFlowDuration;
  GitmappAntigravityFlow.groupActivityTimeline = groupActivityTimeline;
  GitmappAntigravityFlow.supportsReasoningModel = supportsReasoningModel;
  GitmappAntigravityFlow.reasoningEffortsFor = reasoningEffortsFor;
  GitmappAntigravityFlow.REASONING_EFFORT_LABELS = REASONING_EFFORT_LABELS;
  GitmappAntigravityFlow.QUEUE_MODE_LABELS = QUEUE_MODE_LABELS;
  GitmappAntigravityFlow.normalizeQueueItem = normalizeQueueItem;
  GitmappAntigravityFlow.normalizeQueueList = normalizeQueueList;
  GitmappAntigravityFlow.serializeQueueForStorage = serializeQueueForStorage;
  GitmappAntigravityFlow.enqueueItem = enqueueItem;
  GitmappAntigravityFlow.updateQueueItem = updateQueueItem;
  GitmappAntigravityFlow.removeQueueItem = removeQueueItem;
  GitmappAntigravityFlow.promoteQueueItem = promoteQueueItem;
  GitmappAntigravityFlow.reorderQueueItem = reorderQueueItem;

  global.GitmappAntigravityFlow = GitmappAntigravityFlow;
})(typeof window !== "undefined" ? window : globalThis);
