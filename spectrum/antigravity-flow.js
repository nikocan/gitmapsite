// Gitmapp v6.78.0 — Antigravity Akış Zaman Çizelgesi, Akıl Yürütme Etiketleri,
// Prompt Alanına Yapışık Durum Rıhtımı, Açık Türkçe Özet ve Yapay Zekâ Yönlendirme Penceresi.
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

  const DOCK_STATE_META = Object.freeze({
    running: { label: "Çalışıyor", short: "Aktif", icon: "sparkles" },
    waiting: { label: "Onayın bekleniyor", short: "Bekliyor", icon: "clock" },
    paused: { label: "Duraklatıldı", short: "Durdu", icon: "clock" },
    done: { label: "Çalışma hazır", short: "Hazır", icon: "check" },
    error: { label: "Kontrol gerekiyor", short: "Uyarı", icon: "alert" }
  });

  const QUICK_STEER_PRESETS = Object.freeze([
    "Daha sade ve anlaşılır tut",
    "Mobil uyumu öncele",
    "Mevcut düzeni bozma",
    "Bitince hataları kontrol et"
  ]);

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

  function looksTechnical(text) {
    const s = String(text || "").trim();
    if (!s) return false;
    return /^(?:node|npm|pnpm|yarn|npx|git|python|pytest|bash|sh|curl|rg|ls|cat|gh|docker)\b/i.test(s)
      || /[/$\\][\w.-]+\.(?:mjs|js|ts|tsx|jsx|css|html|json|sql|py|yml|yaml)\b/i.test(s)
      || /--[a-z-]+|\b(?:HEAD|origin\/|PR\s*#\d+|stdout|stderr|exit code)\b/i.test(s);
  }

  function plainStepSummary(input) {
    const rawCmd = String(input?.command || input?.detail || "").trim();
    const rawLabel = String(input?.label || input?.text || "").trim();
    const tool = String(input?.tool || "").toLowerCase();
    const phase = String(input?.phase || "").toLowerCase();
    const combined = `${rawLabel} ${rawCmd}`.trim();

    if (/--test|\btest\b|pytest|vitest|jest|verify|rules-check|kontroller/i.test(combined) || tool === "checks" || tool === "validation" || phase === "ci") {
      return {
        plain: "Değişikliklerin hatasız çalıştığı doğrulanıyor",
        detail: "Otomatik kontroller ve kalite kuralları çalıştırılıyor; sonuç netleşince özetlenecek.",
        section: "Doğrulama ve kontroller"
      };
    }
    if (/git\s+(?:fetch|pull|merge|checkout|branch|push|commit)|saving|dala kaydediliyor/i.test(combined) || tool === "save" || tool === "git") {
      return {
        plain: "Çalışma dalı güncelleniyor ve güvenle kaydediliyor",
        detail: "Yaptığın değişiklikler aktif dalda saklanıyor; ana sürüm sen onaylamadan değişmez.",
        section: "Dal ve kayıt"
      };
    }
    if (/workflow|deploy|yayın|canlı/i.test(combined) || tool === "workflow" || tool === "run_workflow" || phase === "deploy") {
      return {
        plain: "Yayın süreci ve canlı kontroller izleniyor",
        detail: "Dağıtım akışının güvenli şekilde tamamlanması takip ediliyor.",
        section: "Yayın süreci"
      };
    }
    if (tool === "design" || /tasarım|renk|stil|tema|bileşen/i.test(rawLabel)) {
      return {
        plain: rawLabel && !looksTechnical(rawLabel) ? rawLabel : "Görsel düzen ve tasarım ayrıntıları şekilleniyor",
        detail: "Renk uyumu, boşluklar ve ekran yerleşimi isteğine göre düzenleniyor.",
        section: "Tasarım ve görünüm"
      };
    }
    if (tool === "edit" || tool === "write" || tool === "generation" || /düzenleniyor|hazırlanıyor|yazılıyor|kod alınıyor/i.test(combined) || phase === "edit") {
      return {
        plain: rawLabel && !looksTechnical(rawLabel) ? rawLabel : "İstediğin ekran ve değişiklikler hazırlanıyor",
        detail: "Proje dosyaları güncelleniyor; bitince canlı önizlemede hemen görebileceksin.",
        section: "Uygulama düzenleme"
      };
    }
    if (tool === "read" || tool === "list" || tool === "grep" || tool === "repository" || tool === "search" || /okunuyor|taranıyor|aranıyor|inceleniyor/i.test(combined) || phase === "explore") {
      return {
        plain: "Proje yapısı ve mevcut bölümler inceleniyor",
        detail: "Doğru yere dokunmak ve çalışan kısımları bozmamak için ilgili dosyalar okunuyor.",
        section: "İnceleme ve analiz"
      };
    }
    if (tool === "run_script" || /^node\s+-e/i.test(rawCmd)) {
      return {
        plain: "Hızlı bir doğrulama kontrolü çalıştırılıyor",
        detail: "Beklenen davranışın doğru sonuç verdiği güvenli bir denemeyle kontrol ediliyor.",
        section: "Hızlı kontrol"
      };
    }
    if (phase === "plan" || /plan/i.test(rawLabel)) {
      return {
        plain: rawLabel && !looksTechnical(rawLabel) ? rawLabel : "Adım adım çalışma planı hazırlanıyor",
        detail: "Yapılacaklar sıralanıyor; onayından sonra uygulamaya geçilecek.",
        section: "Planlama"
      };
    }
    if (phase === "steer" || /yönlendirme not/i.test(rawLabel)) {
      return {
        plain: rawLabel || "Yönlendirme notun çalışmaya eklendi",
        detail: "Yapay zekâ bıraktığın notu algıladı ve sonraki adımı buna göre yönlendiriyor.",
        section: "Yönlendirme notu"
      };
    }
    if (rawLabel && !looksTechnical(rawLabel)) {
      return {
        plain: rawLabel,
        detail: rawCmd && !looksTechnical(rawCmd) && rawCmd !== rawLabel ? rawCmd : "Çalışma adım adım ilerliyor.",
        section: "Aktif bölüm"
      };
    }
    return {
      plain: "İsteğin üzerinde çalışılıyor",
      detail: "Adımlar hazırlanıyor ve sonuçlar sade özetle paylaşılacak.",
      section: "Genel çalışma"
    };
  }

  function summarizeTaskPlain({
    state = "running",
    label = "",
    command = "",
    summary = "",
    tasks = [],
    steps = [],
    workspace = null,
    lastSummary = "",
    errorText = "",
    waitingReason = ""
  } = {}) {
    const resolvedState = DOCK_STATE_META[state] ? state : "running";
    const meta = DOCK_STATE_META[resolvedState];
    const activeTasks = Array.isArray(tasks) ? tasks.filter(Boolean) : [];
    const primary = activeTasks[0] || (label || command ? { id: "active", label, command, tool: "code" } : null);
    const branchLabel = String(workspace?.branch || "").trim();
    const titleLabel = String(workspace?.title || "").trim();
    const sectionLabel = String(workspace?.section || "").trim();
    const technicalCommand = String(primary?.command || command || primary?.detail || "").trim();

    const stepList = (Array.isArray(steps) && steps.length ? steps : activeTasks).filter(Boolean).map((st, idx) => {
      const translated = plainStepSummary(st);
      const rawSt = st.status || (resolvedState === "running" ? "running" : resolvedState === "error" ? "failed" : "completed");
      return {
        id: st.id || `step-${idx}`,
        plainTitle: translated.plain,
        plainDetail: translated.detail,
        technical: String(st.meta?.command || st.command || st.detail || (looksTechnical(st.text || st.label) ? (st.text || st.label) : "")).trim(),
        status: rawSt,
        tool: st.tool || "code",
        section: st.section || translated.section || sectionLabel || "Genel çalışma",
        durationText: Number.isFinite(st.durationMs) ? formatFlowDuration(st.durationMs) : ""
      };
    });

    let headline = String(summary || "").trim();
    let detailSummary = "";

    if (resolvedState === "running") {
      const translated = plainStepSummary(primary || { label, command });
      if (!headline) headline = translated.plain;
      const scopeHint = branchLabel ? `“${branchLabel}” dalında` : (titleLabel ? `“${titleLabel}” çalışmasında` : "Bu çalışma alanında");
      detailSummary = `${scopeHint} ${translated.plain.charAt(0).toLowerCase() + translated.plain.slice(1)}. ${translated.detail}`;
    } else if (resolvedState === "waiting") {
      headline = headline || waitingReason || "Devam etmek için kararın veya yanıtın bekleniyor";
      detailSummary = "Yapay zekâ bir sonraki adıma geçmeden önce senin onayını ya da yönlendirmeni bekliyor. Aşağıdan not bırakarak yön verebilirsin.";
    } else if (resolvedState === "paused") {
      headline = headline || "Çalışma duraklatıldı; kaldığı yerden devam ettirebilir veya notla yön verebilirsin";
      detailSummary = lastSummary
        ? `Son durum: ${String(lastSummary).replace(/\s+/g, " ").trim().slice(0, 220)}`
        : "Bu sayfa şu an beklemede. İstediğin bölüme not bırakarak yapay zekâyı doğrudan yönlendirebilirsin.";
    } else if (resolvedState === "error") {
      const cleanErr = String(errorText || "").replace(/\s+/g, " ").trim().slice(0, 180);
      headline = headline || (cleanErr && !looksTechnical(cleanErr) ? cleanErr : "Son adımda bir engel çıktı; ayrıntıyı inceleyip notla yönlendirebilirsin");
      detailSummary = cleanErr
        ? `Karşılaşılan durum: ${cleanErr}. Aşağıdan kısa bir not bırakıp yeniden çalıştırabilirsin.`
        : "Son işlem tamamlanamadı. Önceki çalışan sürümün korunuyor; not bırakarak yeni yön verebilirsin.";
    } else {
      const cleanLast = String(lastSummary || "").replace(/[#*`]+/g, "").replace(/\s+/g, " ").trim();
      const firstSentence = cleanLast ? (cleanLast.split(/(?<=[.!?])\s+/)[0] || cleanLast).slice(0, 140) : "";
      headline = headline || firstSentence || "Son değişiklikler hazır; inceleyebilir veya not bırakarak geliştirebilirsin";
      detailSummary = cleanLast
        ? cleanLast.slice(0, 320)
        : "Bu çalışma setindeki son adımlar tamamlandı. İstediğin bir bölüme not bırakırsan yapay zekâ sonraki adımda bunu otomatik algılar.";
    }

    return {
      state: resolvedState,
      stateLabel: meta.label,
      stateShort: meta.short,
      stateIcon: meta.icon,
      headline,
      detailSummary,
      branchLabel,
      titleLabel,
      sectionLabel: sectionLabel || stepList.at(-1)?.section || "Genel çalışma",
      technicalCommand,
      plainSteps: stepList
    };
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
    search: "search",
    chat: "chat"
  };

  function iconForTool(tool) {
    return ICON_MAP[tool] || "plug";
  }

  function noteStatusMeta(status) {
    if (status === "applied" || status === "seen") {
      return { cls: "seen", label: "Yapay zekâ algıladı", icon: "check" };
    }
    if (status === "queued") {
      return { cls: "queued", label: "Sırada · AI sonraki adımda algılayacak", icon: "sparkles" };
    }
    if (status === "resolved") {
      return { cls: "resolved", label: "Tamamlandı", icon: "check" };
    }
    return { cls: "active", label: "Aktif · sonraki çalışmaya yön verir", icon: "pin" };
  }

  function GitmappAntigravityFlow({ React, html, Icon }) {
    const { useState, useEffect, useMemo, useRef } = React;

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

    function TaskDetailWindow({
      open,
      onClose,
      plain,
      timeStr,
      metaText,
      notes = [],
      onAddNote = null,
      onRemoveNote = null,
      onResolveNote = null,
      onStop = null,
      onResume = null,
      onOpenFlow = null,
      cancelling = false,
      focusComposer = false
    }) {
      const [selectedStepId, setSelectedStepId] = useState(null);
      const [targetSection, setTargetSection] = useState(plain.sectionLabel || "Genel çalışma");
      const [noteDraft, setNoteDraft] = useState("");
      const [applyAfterRunning, setApplyAfterRunning] = useState(true);
      const [submitting, setSubmitting] = useState(false);
      const noteInputRef = useRef ? useRef(null) : { current: null };

      useEffect(() => {
        if (!open) return;
        setTargetSection((prev) => prev || plain.sectionLabel || "Genel çalışma");
        const onKey = (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose && onClose();
          }
        };
        if (typeof global.addEventListener === "function") {
          global.addEventListener("keydown", onKey);
          return () => global.removeEventListener("keydown", onKey);
        }
      }, [open, onClose]);

      useEffect(() => {
        if (open && focusComposer && noteInputRef.current) {
          try { noteInputRef.current.focus(); } catch {}
        }
      }, [open, focusComposer]);

      if (!open) return null;

      const isRunning = plain.state === "running" || plain.state === "waiting";
      const safeNotes = Array.isArray(notes) ? notes : [];
      const activeNotes = safeNotes.filter((n) => n.status !== "resolved");
      const resolvedNotes = safeNotes.filter((n) => n.status === "resolved");

      const submitNote = async (applyNow) => {
        const cleaned = noteDraft.trim();
        if (!cleaned || !onAddNote || submitting) return;
        setSubmitting(true);
        try {
          await onAddNote({
            text: cleaned,
            targetSection: targetSection || plain.sectionLabel || "Genel çalışma",
            branch: plain.branchLabel || "",
            applyNow: !!applyNow
          });
          setNoteDraft("");
        } finally {
          setSubmitting(false);
        }
      };

      const targetStep = (step) => {
        setTargetSection(step.section || step.plainTitle);
        setSelectedStepId(step.id);
        if (noteInputRef.current) {
          try { noteInputRef.current.focus(); } catch {}
        }
      };

      const dialogNode = html`<div class="ag-detail-backdrop" onClick=${(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
        <div class="ag-detail-modal" role="dialog" aria-modal="true" aria-label="Çalışma özeti ve yönlendirme penceresi" data-state=${plain.state}>
          <header class="ag-detail-head">
            <div class="ag-detail-head-main">
              <span class="ag-detail-state-pill" data-state=${plain.state}>
                <span class="ag-task-dock-dot" data-state=${plain.state} aria-hidden="true"></span>
                <span>${plain.stateLabel}</span>
              </span>
              <h2 class="ag-detail-title">${plain.titleLabel || "Çalışma özeti"}</h2>
              <div class="ag-detail-sub">
                ${plain.branchLabel && html`<span class="ag-detail-chip"><${Icon} n="branch" s=${12}/> ${plain.branchLabel}</span>`}
                ${timeStr && html`<span class="ag-detail-chip"><${Icon} n="clock" s=${12}/> ${timeStr}</span>`}
                ${metaText && html`<span class="ag-detail-chip">${metaText}</span>`}
              </div>
            </div>
            <button type="button" class="ag-detail-close" aria-label="Pencereyi kapat" onClick=${onClose}><${Icon} n="x" s=${16}/></button>
          </header>

          <div class="ag-detail-body">
            <section class="ag-detail-card ag-detail-summary-card" aria-label="Açık çalışma özeti">
              <div class="ag-detail-card-head">
                <strong>Şu an ne oluyor?</strong>
                <div class="ag-detail-quick-acts">
                  ${isRunning && onStop && html`<button type="button" class="ag-detail-btn danger" disabled=${!!cancelling} onClick=${onStop}><${Icon} n="stop" s=${13}/><span>${cancelling ? "Durduruluyor…" : "Durdur"}</span></button>`}
                  ${!isRunning && onResume && html`<button type="button" class="ag-detail-btn primary" onClick=${() => { onClose && onClose(); onResume(); }}><${Icon} n="play" s=${13}/><span>Kaldığı yerden sürdür</span></button>`}
                  ${onOpenFlow && html`<button type="button" class="ag-detail-btn" onClick=${() => { onOpenFlow(); onClose && onClose(); }}><${Icon} n="list" s=${13}/><span>Akışı aç</span></button>`}
                </div>
              </div>
              <p class="ag-detail-headline">${plain.headline}</p>
              <p class="ag-detail-explain">${plain.detailSummary}</p>
              ${plain.technicalCommand && html`<details class="ag-detail-tech">
                <summary>Teknik ayrıntıyı göster</summary>
                <code>${plain.technicalCommand}</code>
              </details>`}
            </section>

            ${plain.plainSteps.length > 0 && html`<section class="ag-detail-card" aria-label="Adım adım ayrıntı">
              <div class="ag-detail-card-head">
                <strong>Adım adım ayrıntı</strong>
                <span class="ag-detail-count">${plain.plainSteps.length} adım</span>
              </div>
              <div class="ag-detail-steps">
                ${plain.plainSteps.map((step) => {
                  const isOpen = selectedStepId === step.id;
                  const stIcon = step.status === "failed" ? "alert" : step.status === "running" ? "sparkles" : step.status === "waiting" ? "clock" : "check";
                  return html`<div key=${step.id} class=${"ag-detail-step" + (isOpen ? " is-open" : "")} data-state=${step.status}>
                    <button type="button" class="ag-detail-step-head" aria-expanded=${isOpen} onClick=${() => setSelectedStepId(isOpen ? null : step.id)}>
                      <span class="ag-detail-step-ic" aria-hidden="true"><${Icon} n=${stIcon} s=${13}/></span>
                      <span class="ag-detail-step-copy">
                        <b>${step.plainTitle}</b>
                        <small>${step.section}</small>
                      </span>
                      ${step.durationText && html`<time class="ag-detail-step-time">${step.durationText}</time>`}
                      <${Icon} n=${isOpen ? "chevDown" : "chevRight"} s=${13}/>
                    </button>
                    ${isOpen && html`<div class="ag-detail-step-body">
                      <p>${step.plainDetail}</p>
                      ${step.technical && html`<details class="ag-detail-tech"><summary>Teknik kayıt</summary><code>${step.technical}</code></details>`}
                      ${onAddNote && html`<button type="button" class="ag-detail-btn subtle" onClick=${() => targetStep(step)}><${Icon} n="pin" s=${12}/><span>Bu bölüme not bırak</span></button>`}
                    </div>`}
                  </div>`;
                })}
              </div>
            </section>`}

            ${onAddNote && html`<section class="ag-detail-card ag-detail-steer-card" aria-label="Bölüme not bırak ve yapay zekâyı yönlendir">
              <div class="ag-detail-card-head">
                <strong>Bu bölüme not bırak · Yapay zekâyı yönlendir</strong>
                <span class="ag-detail-target-pill">
                  <${Icon} n="pin" s=${12}/>
                  <span>${targetSection || "Genel çalışma"}</span>
                  ${targetSection && targetSection !== "Genel çalışma" && html`<button type="button" class="ag-detail-target-reset" aria-label="Hedef bölümü sıfırla" onClick=${() => setTargetSection("Genel çalışma")}><${Icon} n="x" s=${11}/></button>`}
                </span>
              </div>
              <p class="ag-detail-steer-hint">${isRunning
                ? "Bıraktığın not çalışan yapay zekâya iletilir; sonraki adımda otomatik algılanıp çalışmaya yön verir."
                : "Bıraktığın not bu çalışma alanına sabitlenir; yapay zekâ bir sonraki adımda bunu doğrudan algılar ve uygular."}</p>
              <div class="ag-detail-presets" role="group" aria-label="Hızlı yönlendirme notları">
                ${QUICK_STEER_PRESETS.map((preset) => html`<button key=${preset} type="button" class="ag-detail-preset" onClick=${() => setNoteDraft((prev) => prev.trim() ? `${prev.trim()}. ${preset}` : preset)}>${preset}</button>`)}
              </div>
              <textarea
                ref=${noteInputRef}
                class="ag-detail-textarea"
                rows="3"
                aria-label="Çalışmaya yönlendirme notu"
                placeholder="Örn. Renk kontrastını artır, mobil görünümde üst menüyü tek satırda tut, bu bölümden sonra test et…"
                value=${noteDraft}
                onInput=${(e) => setNoteDraft(e.target.value)}
                onKeyDown=${(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && noteDraft.trim()) {
                    e.preventDefault();
                    submitNote(isRunning ? applyAfterRunning : true);
                  }
                }}
              ></textarea>
              ${isRunning && html`<label class="ag-detail-check">
                <input type="checkbox" aria-label="Mevcut adım bitince notu otomatik uygula" checked=${applyAfterRunning} onChange=${(e) => setApplyAfterRunning(e.target.checked)}/>
                <span>Mevcut adım bitince notu otomatik uygula (canlı akışta hemen algılanır)</span>
              </label>`}
              <div class="ag-detail-steer-actions">
                ${isRunning
                  ? html`<button type="button" class="ag-detail-btn primary" disabled=${!noteDraft.trim() || submitting} onClick=${() => submitNote(applyAfterRunning)}><${Icon} n="sparkles" s=${14}/><span>${submitting ? "İletiliyor…" : "Notu bırak · AI algılasın"}</span></button>`
                  : html`<button type="button" class="ag-detail-btn primary" disabled=${!noteDraft.trim() || submitting} onClick=${() => submitNote(true)}><${Icon} n="send" s=${14}/><span>${submitting ? "Başlatılıyor…" : "Notla yönlendir ve çalıştır"}</span></button>
                    <button type="button" class="ag-detail-btn" disabled=${!noteDraft.trim() || submitting} onClick=${() => submitNote(false)}><${Icon} n="pin" s=${14}/><span>Yalnız notu kaydet</span></button>`}
              </div>

              ${safeNotes.length > 0 && html`<div class="ag-detail-notes" aria-label="Kayıtlı yönlendirme notları">
                <div class="ag-detail-notes-head">
                  <span>Bırakılan notlar (${activeNotes.length} aktif${resolvedNotes.length ? ` · ${resolvedNotes.length} tamamlandı` : ""})</span>
                </div>
                ${safeNotes.map((note) => {
                  const st = noteStatusMeta(note.status);
                  return html`<div key=${note.id} class=${"ag-detail-note is-" + st.cls}>
                    <div class="ag-detail-note-top">
                      ${(note.targetSection || note.section) && html`<span class="ag-detail-note-sec">${note.targetSection || note.section}</span>`}
                      <span class=${"ag-detail-note-badge is-" + st.cls}><${Icon} n=${st.icon} s=${11}/><span>${st.label}</span></span>
                      <span class="ag-task-dock-spacer"></span>
                      ${onResolveNote && html`<button type="button" class="ag-detail-note-act" aria-label=${note.status === "resolved" ? "Notu yeniden etkinleştir" : "Notu tamamlandı işaretle"} title=${note.status === "resolved" ? "Yeniden etkinleştir" : "Tamamlandı"} onClick=${() => onResolveNote(note)}><${Icon} n="check" s=${12}/></button>`}
                      ${onRemoveNote && html`<button type="button" class="ag-detail-note-act" aria-label="Notu sil" title="Sil" onClick=${() => onRemoveNote(note)}><${Icon} n="x" s=${12}/></button>`}
                    </div>
                    <p class="ag-detail-note-text">${note.text}</p>
                    ${note.aiAck && html`<small class="ag-detail-note-ack">${note.aiAck}</small>`}
                  </div>`;
                })}
              </div>`}
            </section>`}
          </div>
        </div>
      </div>`;

      if (typeof document !== "undefined" && global.ReactDOM && typeof global.ReactDOM.createPortal === "function") {
        return global.ReactDOM.createPortal(dialogNode, document.body);
      }
      return dialogNode;
    }

    function RunningTaskDock({
      tasks = [],
      steps = [],
      state = "running",
      attached = true,
      workspace = null,
      summary = "",
      lastSummary = "",
      errorText = "",
      waitingReason = "",
      label = "",
      command = "",
      elapsedSec = null,
      metaText = "",
      cancelling = false,
      notes = [],
      onAddNote = null,
      onRemoveNote = null,
      onResolveNote = null,
      onStop = null,
      onResume = null,
      onOpenFlow = null,
      onTrack = null,
      flowId = "",
      flowOpen = false,
      statusRole = false,
      initialDetailOpen = false
    }) {
      const [expanded, setExpanded] = useState(false);
      const [detailOpen, setDetailOpen] = useState(!!initialDetailOpen);
      const [focusComposer, setFocusComposer] = useState(false);

      const resolvedState = DOCK_STATE_META[state] ? state : "running";
      const isRunning = resolvedState === "running" || resolvedState === "waiting";
      const activeTasks = Array.isArray(tasks) && tasks.length
        ? tasks
        : (label || command ? [{ id: "active", label, command, tool: "code" }] : []);

      const plain = useMemo(() => summarizeTaskPlain({
        state: resolvedState,
        label,
        command,
        summary,
        tasks: activeTasks,
        steps: Array.isArray(steps) && steps.length ? steps : activeTasks,
        workspace,
        lastSummary,
        errorText,
        waitingReason
      }), [resolvedState, label, command, summary, activeTasks, steps, workspace, lastSummary, errorText, waitingReason]);

      const safeNotes = Array.isArray(notes) ? notes : [];
      const activeNoteCount = safeNotes.filter((n) => n.status !== "resolved").length;
      const seenNoteCount = safeNotes.filter((n) => n.status === "seen" || n.status === "applied").length;

      if (!activeTasks.length && !summary && !lastSummary && !errorText && !waitingReason && !safeNotes.length && !workspace?.branch && !workspace?.title) {
        return null;
      }

      const count = Math.max(1, activeTasks.length);
      const timeStr = Number.isFinite(elapsedSec) ? formatFlowDuration(elapsedSec * 1000) : "";
      const headLabel = resolvedState === "running"
        ? `${count} görev çalışıyor`
        : plain.stateLabel;

      const openDetail = (focusNote = false) => {
        setFocusComposer(!!focusNote);
        setDetailOpen(true);
        if (typeof onTrack === "function") onTrack(focusNote ? "task-dock-steer" : "task-dock-detail");
      };

      const dockCls = "ag-task-dock" + (attached ? " is-attached" : "") + ` is-${resolvedState}`;

      return html`<div class=${dockCls} data-state=${resolvedState} role=${statusRole ? "status" : "region"} aria-label=${isRunning ? "Çalışan görevler ve yönlendirme" : "Çalışma durumu ve yönlendirme"}>
        <div class="ag-task-dock-head">
          <button type="button" class="ag-task-dock-toggle" aria-expanded=${expanded} onClick=${() => setExpanded((v) => !v)}>
            <span class="ag-task-dock-dot" data-state=${resolvedState} aria-hidden="true"></span>
            <span class="ag-task-dock-count">${headLabel}</span>
            ${plain.branchLabel && html`<span class="ag-task-dock-branch"><${Icon} n="branch" s=${11}/><span>${plain.branchLabel}</span></span>`}
            ${timeStr && html`<time class="ag-task-dock-time">${timeStr}</time>`}
            ${metaText && html`<span class="ag-task-dock-meta">${metaText}</span>`}
            ${activeNoteCount > 0 && html`<span class=${"ag-task-dock-note-pill" + (seenNoteCount > 0 ? " is-seen" : "")}>${activeNoteCount} not${seenNoteCount > 0 ? " · AI algıladı" : ""}</span>`}
            <span class="ag-task-dock-spacer"></span>
            <${Icon} n=${expanded ? "chevUp" : "chevDown"} s=${14}/>
          </button>
          <button type="button" class="ag-task-dock-detail-btn" aria-haspopup="dialog" aria-expanded=${detailOpen} onClick=${() => openDetail(false)}>
            <${Icon} n="sparkles" s=${12}/>
            <span>${onAddNote ? "Detay & Not" : "Detay"}</span>
          </button>
          ${onOpenFlow && html`<button type="button" class="ag-task-dock-flow" aria-controls=${flowId || undefined} aria-expanded=${flowOpen} onClick=${onOpenFlow}>${flowOpen ? "Akışı gizle" : "Akış"}</button>`}
        </div>
        <div class="ag-task-dock-row" title=${plain.technicalCommand || plain.headline}>
          <button type="button" class="ag-task-dock-summary-btn" onClick=${() => openDetail(false)} title=${plain.technicalCommand || plain.headline}>
            <span class="ag-task-dock-state-ic" aria-hidden="true"><${Icon} n=${plain.stateIcon} s=${13}/></span>
            <span class="ag-task-dock-summary">${plain.headline}</span>
          </button>
          ${isRunning && onStop && html`<button type="button" class="ag-task-dock-stop" aria-label="Görevi durdur" title="Durdur" disabled=${!!cancelling} onClick=${onStop}><${Icon} n="stop" s=${13}/></button>`}
          ${!isRunning && onResume && html`<button type="button" class="ag-task-dock-resume" aria-label="Çalışmayı sürdür" title="Sürdür" onClick=${onResume}><${Icon} n="play" s=${12}/><span>Sürdür</span></button>`}
          ${onAddNote && html`<button type="button" class="ag-task-dock-note-btn" aria-label="Bu çalışmaya yönlendirme notu bırak" title="Not bırak" onClick=${() => openDetail(true)}><${Icon} n="pin" s=${13}/></button>`}
        </div>
        ${expanded && html`<div class="ag-task-dock-list">
          <p class="ag-task-dock-inline-explain">${plain.detailSummary}</p>
          ${plain.plainSteps.slice(-4).map((step, idx) => html`<div key=${step.id || idx} class="ag-task-dock-item" data-state=${step.status}>
            <span class="ag-task-dock-item-ic" aria-hidden="true"><${Icon} n=${iconForTool(step.tool)} s=${13}/></span>
            <span class="ag-task-dock-item-text">${step.plainTitle}</span>
            ${step.durationText && html`<time class="ag-task-dock-time">${step.durationText}</time>`}
          </div>`)}
          <div class="ag-task-dock-inline-foot">
            <button type="button" class="ag-task-dock-inline-open" onClick=${() => openDetail(false)}>Tüm ayrıntıları ve not penceresini aç</button>
          </div>
        </div>`}
        <${TaskDetailWindow}
          open=${detailOpen}
          onClose=${() => setDetailOpen(false)}
          plain=${plain}
          timeStr=${timeStr}
          metaText=${metaText}
          notes=${safeNotes}
          onAddNote=${onAddNote}
          onRemoveNote=${onRemoveNote}
          onResolveNote=${onResolveNote}
          onStop=${onStop}
          onResume=${onResume}
          onOpenFlow=${onOpenFlow}
          cancelling=${cancelling}
          focusComposer=${focusComposer}
        />
      </div>`;
    }

    return {
      AntigravityFlowFeed,
      RunningTaskDock,
      TaskDetailWindow,
      formatFlowDuration,
      groupActivityTimeline,
      plainStepSummary,
      summarizeTaskPlain,
      supportsReasoningModel,
      reasoningEffortsFor,
      REASONING_EFFORT_LABELS
    };
  }

  GitmappAntigravityFlow.formatFlowDuration = formatFlowDuration;
  GitmappAntigravityFlow.groupActivityTimeline = groupActivityTimeline;
  GitmappAntigravityFlow.plainStepSummary = plainStepSummary;
  GitmappAntigravityFlow.summarizeTaskPlain = summarizeTaskPlain;
  GitmappAntigravityFlow.supportsReasoningModel = supportsReasoningModel;
  GitmappAntigravityFlow.reasoningEffortsFor = reasoningEffortsFor;
  GitmappAntigravityFlow.REASONING_EFFORT_LABELS = REASONING_EFFORT_LABELS;

  global.GitmappAntigravityFlow = GitmappAntigravityFlow;
})(typeof window !== "undefined" ? window : globalThis);
