/* Gitmapp v6.114.0 — Görev çubuğu: Stüdyo yapılacakları her madde ayrı bölüm olarak.
 * Gitmapp v6.113.0 — Canlı akış: işlem türüne göre hareketli glifler, bölümlü ilerleme çubuğu, açılır adımlar.
 * Gitmapp v6.108.0 — Çalışma paneli
 * Sohbet, Stüdyo ve Kod Ajanı'nın yaptığı işler sohbet akışında tek satırlık bir iz (WorkTrail) olarak kalır;
 * ayrıntılar, açıklamalar ve sonuç sağ paneldeki "Çalışma" sekmesinde (WorkPanelView) adım adım gösterilir.
 * İş başladığında panel otomatik açılır (cihazda kapatılabilir tercih). Bağımlılık yok.
 */
(function (global) {
  "use strict";

  const PREF_KEY = "gm.workPanel.auto";
  const MAX_RUNS = 12;

  const PHASES = [
    ["plan", "Anlama ve plan", "brain", "İsteğini okudu, bağlamı ve uygun becerileri seçip yapılacakları sıraladı."],
    ["inspect", "İnceleme", "search", "Proje dosyalarını, depoyu veya web kaynaklarını okuyup gereken bilgiyi topladı."],
    ["build", "Üretim", "code", "Kodu, tasarımı veya içeriği yazdı ya da değiştirdi."],
    ["check", "Kontrol", "shield", "Testleri, dosya denetimlerini ve önizlemeyi çalıştırıp sonucu doğruladı."],
    ["ship", "Kaydetme ve yayın", "rocket", "Değişikliği kaydetti, dala gönderdi, PR açtı veya yayın adımını başlattı."],
    ["other", "Diğer adımlar", "sparkles", "İşi tamamlamak için yapılan yardımcı adımlar."],
  ];
  const PHASE_SHORT = { plan: "plan", inspect: "inceleme", build: "üretim", check: "kontrol", ship: "kayıt/yayın", other: "diğer" };

  const STATE = {
    running: ["Çalışıyor", "sparkles"],
    waiting: ["Yanıtın bekleniyor", "clock"],
    done: ["Tamamlandı", "check"],
    stopped: ["Durduruldu", "stop"],
    failed: ["Sorun oluştu", "alert"],
  };

  /* ---------- Saf işlevler (testlenir) ---------- */
  function phaseOf(entry) {
    const tool = String(entry?.tool || "");
    const key = String(entry?.id || "").split(":").at(-1);
    if (["search", "read", "grep", "list", "repository", "web", "fetch", "browse"].includes(tool)) return "inspect";
    if (["check", "checks", "validation", "test", "preview", "verify"].includes(tool)) return "check";
    if (["save", "git", "github", "run_workflow", "deploy", "publish", "pr", "merge"].includes(tool)) return "ship";
    if (["edit", "write", "generation", "code", "run_script", "design", "image", "media"].includes(tool)) return "build";
    if (["model", "plan", "skills"].includes(tool) || /plan|todo|context|skill|expertise|design-direction|tool-selection|reference/.test(key)) return "plan";
    return "other";
  }

  const filePath = (entry) => {
    const meta = entry?.meta || {};
    const raw = [meta.path, meta.file, entry?.detail].find((v) => typeof v === "string" && /^[\w@./-]+\.[a-z0-9]{1,8}$/i.test(v.trim()));
    return raw ? raw.trim() : "";
  };

  function runState(run) {
    if (!run) return "done";
    if (run.stopped) return "stopped";
    if (run.failed) return "failed";
    if (run.waiting) return "waiting";
    return run.running ? "running" : "done";
  }

  function elapsedOf(run, now = Date.now()) {
    if (Number.isFinite(run?.elapsed) && run.elapsed > 0) return Math.floor(run.elapsed);
    if (run?.running && Number.isFinite(run?.startedAt)) return Math.max(0, Math.floor((now - run.startedAt) / 1000));
    return null;
  }

  function duration(sec) {
    if (!Number.isFinite(sec)) return "";
    return sec >= 60 ? Math.floor(sec / 60) + " dk " + (sec % 60) + " sn" : sec + " sn";
  }

  function panelModel(run) {
    const entries = (Array.isArray(run?.entries) ? run.entries : []).filter((e) => e && e.text);
    const groups = new Map(PHASES.map(([id, name, icon, explain]) => [id, { id, name, icon, explain, items: [], state: "done" }]));
    for (const e of entries) groups.get(phaseOf(e)).items.push({
      id: String(e.id ?? e.text), text: String(e.text), detail: e.detail && !String(e.text).includes(e.detail) ? String(e.detail) : "",
      status: e.status || "completed",
    });
    const phases = [...groups.values()].filter((g) => g.items.length).map((g) => ({
      ...g,
      state: g.items.some((i) => i.status === "failed") ? "failed" : g.items.some((i) => i.status === "running") ? "running"
        : g.items.some((i) => i.status === "waiting") ? "waiting" : g.items.some((i) => i.status === "cancelled") ? "stopped" : "done",
    }));
    const current = run?.running ? entries.findLast((e) => e.status === "running") || null : null;
    const files = [...new Set(entries.filter((e) => ["edit", "write"].includes(e.tool)).map(filePath).filter(Boolean))].slice(0, 12);
    const state = runState(run);
    const counts = phases.filter((p) => p.id !== "other").map((p) => p.items.length + " " + PHASE_SHORT[p.id]).join(" · ");
    const summary = state === "running" ? "" :
      (entries.length ? entries.length + " adımda " + STATE[state][0].toLowerCase() : STATE[state][0]) + (counts ? ": " + counts : "") + ".";
    return { state, phases, current, files, steps: entries.length, summary };
  }

  function trailText(run) {
    const m = panelModel(run);
    const label = m.state === "running" ? (m.current?.text || run?.label || "Çalışıyor") : (run?.label || STATE[m.state][0]);
    return { state: m.state, label, steps: m.steps };
  }

  /* ---------- v6.113: işlem türleri ve bölümlü ilerleme ---------- */
  // Her işlem türünün kendi grafiği (glif), rengi ve "şu an ne yapıyor" fiili vardır.
  const KINDS = {
    plan: { label: "Plan", verb: "Planlıyor" },
    inspect: { label: "İnceleme", verb: "İnceliyor" },
    web: { label: "Araştırma", verb: "Araştırıyor" },
    build: { label: "Üretim", verb: "Yazıyor" },
    design: { label: "Tasarım", verb: "Tasarlıyor" },
    check: { label: "Kontrol", verb: "Doğruluyor" },
    ship: { label: "Yayın", verb: "Gönderiyor" },
    other: { label: "Adım", verb: "Çalışıyor" },
  };
  const FLOW = ["plan", "inspect", "build", "check", "ship"];

  function kindOf(entry) {
    const tool = String(entry?.tool || "");
    if (["web", "fetch", "browse"].includes(tool)) return "web";
    if (["design", "image", "media"].includes(tool)) return "design";
    return phaseOf(entry);
  }

  // Claude'un görev çubuğu gibi: her aşama bir bölüm. Biten dolu, süren canlı, sıradaki boş, atlanan sönük.
  function segmentsOf(model) {
    const byId = new Map((model?.phases || []).map((p) => [p.id, p]));
    const running = model?.state === "running";
    const liveIdx = running ? FLOW.findIndex((id) => byId.get(id)?.state === "running") : -1;
    const lastIdx = FLOW.reduce((acc, id, i) => (byId.has(id) ? i : acc), -1);
    const pivot = liveIdx >= 0 ? liveIdx : lastIdx;
    return FLOW.map((id, i) => {
      const p = byId.get(id);
      let state;
      if (p) state = p.state;
      else if (running && pivot < 0) state = i === 0 ? "running" : "pending";
      else if (running && i > pivot) state = "pending";
      else state = "skipped";
      return { id, label: PHASES.find((x) => x[0] === id)[1], short: KINDS[id].label, state, count: p ? p.items.length : 0 };
    });
  }

  // v6.114: Yapılacaklar maddeleri (Stüdyo panosu) — her madde çubukta ayrı bir bölüm.
  const TRACK_KIND = { design: "design", development: "build", connector: "web", delivery: "ship" };
  function taskKind(item) {
    if (TRACK_KIND[item?.track]) return TRACK_KIND[item.track];
    const ph = String(item?.phase || "");
    return ph === "design" ? "design" : ph === "connect" ? "web" : ph === "deliver" ? "ship" : ph === "inspect" ? "inspect" : "build";
  }
  // runState: işin genel durumu (running/done/failed/stopped/waiting). Anlık görüntüde "run" kalan madde iş bitince sonuca göre çözülür.
  function taskSegmentsOf(tasks, runState = "running") {
    return (Array.isArray(tasks) ? tasks : []).filter(Boolean).map((t, i) => {
      const st = t.skipped || t.state === "skip" ? "skip" : t.state || "wait";
      const state = st === "done" ? "done" : st === "err" ? "failed" : st === "skip" ? "skipped"
        : st === "run" ? (runState === "running" ? "running" : runState === "failed" ? "failed" : runState === "stopped" ? "stopped" : runState === "waiting" ? "waiting" : "done")
        : "pending";
      return { id: String(t.id || i), index: i, label: String(t.title || "Adım " + (i + 1)).slice(0, 120), kind: taskKind(t), state };
    });
  }
  function taskProgress(segs) {
    const active = segs.filter((x) => x.state !== "skipped");
    return { done: active.filter((x) => x.state === "done").length, total: active.length, current: segs.find((x) => ["running", "failed", "waiting"].includes(x.state)) || null };
  }

  function progressOf(model) {
    const segs = segmentsOf(model).filter((s) => s.state !== "skipped");
    if (!segs.length) return 0;
    const done = segs.filter((s) => s.state === "done").length + segs.filter((s) => s.state === "running").length * 0.5;
    return Math.round((done / segs.length) * 100);
  }

  /* ---------- Depo (bütün akışların yayınladığı işler) ---------- */
  const listeners = new Set();
  let runs = [];
  let selected = null;
  let version = 0;
  let auto = (() => { try { return global.localStorage?.getItem(PREF_KEY) !== "0"; } catch { return true; } })();
  const emit = () => { version++; listeners.forEach((fn) => { try { fn(); } catch {} }); };
  const signal = (action, query = "") => { try { global.dispatchEvent?.(new CustomEvent("gm:track", { detail: { name: "work_panel", meta: { query: action + (query ? ":" + query : "") } } })); } catch {} };

  const sameRun = (a, b) => a && b && a.running === b.running && a.stopped === b.stopped && a.failed === b.failed && a.waiting === b.waiting &&
    a.label === b.label && a.result === b.result && a.elapsed === b.elapsed && a.context === b.context &&
    JSON.stringify(a.tasks || null) === JSON.stringify(b.tasks || null) &&
    (a.entries || []).length === (b.entries || []).length &&
    (a.entries || []).every((e, i) => e.status === b.entries[i]?.status && e.text === b.entries[i]?.text);

  function publish(input) {
    if (!input || !input.id) return;
    const prev = runs.find((r) => r.id === input.id);
    const run = { startedAt: Date.now(), ...prev, ...input, entries: Array.isArray(input.entries) ? input.entries.slice(-80) : prev?.entries || [], updatedAt: Date.now() };
    if (prev && sameRun(prev, run)) return;
    const isNewRun = !prev && run.running;
    runs = [run, ...runs.filter((r) => r.id !== run.id)].sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0)).slice(0, MAX_RUNS);
    if (isNewRun) selected = run.id;
    else if (!selected) selected = run.id;
    emit();
    if (isNewRun && auto && (global.matchMedia?.("(min-width:960px)").matches ?? true)) {
      try { global.dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { open: true, tab: "work", auto: true } })); } catch {}
      signal("auto-open", run.source);
    }
  }

  function open(id) {
    if (id && runs.some((r) => r.id === id)) selected = id;
    emit();
    try { global.dispatchEvent(new CustomEvent("gm:magic-panel", { detail: { open: true, tab: "work" } })); } catch {}
    signal("open");
  }

  function select(id) { if (runs.some((r) => r.id === id)) { selected = id; emit(); } }
  function setAuto(value) {
    auto = !!value;
    try { global.localStorage?.setItem(PREF_KEY, auto ? "1" : "0"); } catch {}
    emit(); signal("auto", auto ? "on" : "off");
  }
  function snapshot() { return { version, runs, selected: runs.find((r) => r.id === selected) || runs[0] || null, auto, busy: runs.some((r) => r.running) }; }
  function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  function reset() { runs = []; selected = null; emit(); }

  const store = { publish, open, select, setAuto, snapshot, subscribe, reset };

  /* ---------- Bileşenler ---------- */
  function makeComponents({ React, html, Icon }) {
    const { useEffect, useState, useSyncExternalStore } = React;
    const useStore = () => {
      useSyncExternalStore(subscribe, () => version);
      return snapshot();
    };
    const useTick = (on) => {
      const [, setT] = useState(0);
      useEffect(() => { if (!on) return; const t = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(t); }, [on]);
    };

    /* ---------- Glifler: her işlem türü için ayrı, canlı küçük grafik ---------- */
    const G = {
      plan: '<circle cx="12" cy="12" r="2.4" class="gl-core"/><g class="gl-orbit"><circle cx="12" cy="4.6" r="1.7"/><circle cx="18.4" cy="15.7" r="1.5" opacity=".7"/><circle cx="5.6" cy="15.7" r="1.3" opacity=".45"/></g>',
      inspect: '<rect x="5" y="3.5" width="14" height="17" rx="3" class="gl-line"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" class="gl-line gl-soft"/><rect x="4" y="7" width="16" height="2" rx="1" class="gl-beam"/>',
      web: '<circle cx="12" cy="12" r="2.2" class="gl-core"/><circle cx="12" cy="12" r="5" class="gl-line gl-ripple"/><circle cx="12" cy="12" r="5" class="gl-line gl-ripple gl-d2"/>',
      build: '<rect x="4" y="5.5" width="12" height="2.4" rx="1.2" class="gl-bar"/><rect x="4" y="10.8" width="16" height="2.4" rx="1.2" class="gl-bar gl-d2"/><rect x="4" y="16.1" width="8" height="2.4" rx="1.2" class="gl-bar gl-d3"/><rect x="14" y="15" width="1.8" height="4.6" rx=".9" class="gl-caret"/>',
      design: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.2" class="gl-tile"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="3.75" class="gl-tile gl-d2"/><rect x="8.25" y="13" width="7.5" height="7.5" rx="2.2" class="gl-tile gl-d3"/>',
      check: '<circle cx="12" cy="12" r="8" class="gl-line gl-soft"/><circle cx="12" cy="12" r="8" class="gl-arc"/><path d="m8.3 12.4 2.6 2.6 4.9-5.2" class="gl-line gl-tick"/>',
      ship: '<path d="M4 16.5h16" class="gl-line gl-soft"/><circle cx="4" cy="16.5" r="1.6" class="gl-core"/><circle cx="20" cy="16.5" r="2.3" class="gl-line"/><circle cx="4" cy="16.5" r="2" class="gl-run"/><path d="M12 4v7m-3-3 3-3 3 3" class="gl-line gl-lift"/>',
      other: '<path d="M12 3.5 13.7 10.3 20.5 12 13.7 13.7 12 20.5 10.3 13.7 3.5 12 10.3 10.3z" class="gl-star"/>',
    };
    function FlowGlyph({ kind = "other", state = "done", size = 18 }) {
      const k = G[kind] ? kind : "other";
      return html`<span class="gm-fglyph" data-kind=${k} data-state=${state} style=${{ width: size + "px", height: size + "px" }} aria-hidden="true">
        <svg viewBox="0 0 24 24" width=${size} height=${size} dangerouslySetInnerHTML=${{ __html: G[k] }}></svg>
      </span>`;
    }

    const STATE_WORD = { done: "tamamlandı", running: "sürüyor", waiting: "bekliyor", failed: "sorunlu", stopped: "durduruldu", pending: "sırada", skipped: "yok" };
    /* Bölümlü ilerleme çubuğu (Claude görev çubuğu benzeri). labels: altında aşama adları */
    function FlowBar({ model, labels = false }) {
      const segs = segmentsOf(model);
      const aria = "Aşamalar: " + segs.filter((x) => x.state !== "skipped").map((x) => x.label + " " + STATE_WORD[x.state]).join(", ");
      return html`<div class=${"gm-fbar" + (labels ? " is-labeled" : "")} role="img" aria-label=${aria}>
        ${segs.map((x) => html`<span key=${x.id} class="gm-fseg" data-kind=${x.id} data-state=${x.state} title=${x.label + (x.count ? " · " + x.count + " adım" : "") + " · " + STATE_WORD[x.state]}>
          <i></i>${labels && html`<small>${x.short}${x.count ? html` <b>${x.count}</b>` : ""}</small>`}
        </span>`)}
      </div>`;
    }

    /* Görev çubuğu: her yapılacak madde bir bölüm (Claude'un görev çubuğu gibi). onPick verilirse bölümler tıklanır. */
    function TaskBar({ tasks, runState = "running", onPick, current }) {
      const segs = taskSegmentsOf(tasks, runState);
      if (!segs.length) return null;
      const p = taskProgress(segs);
      const aria = `Yapılacaklar: ${p.done}/${p.total} tamamlandı` + (p.current ? `, şu an ${p.current.index + 1}. adım: ${p.current.label}` : "");
      const Tag = onPick ? "button" : "span";
      return html`<div class=${"gm-fbar gm-tbar" + (onPick ? " is-pickable" : "")} style=${{ gridTemplateColumns: `repeat(${segs.length},minmax(0,1fr))` }} role=${onPick ? "group" : "img"} aria-label=${aria}>
        ${segs.map((x) => html`<${Tag} key=${x.id} class=${"gm-fseg" + (current === x.index ? " is-current" : "")} data-kind=${x.kind} data-state=${x.state}
          title=${`${x.index + 1}. ${x.label} · ${STATE_WORD[x.state]}`}
          ...${onPick ? { type: "button", "aria-label": `${x.index + 1}. adıma git: ${x.label} (${STATE_WORD[x.state]})`, onClick: () => onPick(x.index) } : {}}>
          <i></i>
        </${Tag}>`)}
      </div>`;
    }

    /* Aşama dağılımı halkası (bitmiş işlerde özet) */
    function PhaseRing({ model, size = 44 }) {
      const total = model.phases.reduce((n, p) => n + p.items.length, 0) || 1;
      const r = 15.9, c = 2 * Math.PI * r;
      let off = 0;
      return html`<svg class="gm-ring" viewBox="0 0 40 40" width=${size} height=${size} aria-hidden="true">
        <circle cx="20" cy="20" r=${r} class="gm-ring-track"/>
        ${model.phases.map((p) => {
          const len = (p.items.length / total) * c;
          const el = html`<circle key=${p.id} cx="20" cy="20" r=${r} class="gm-ring-seg" data-kind=${p.id} stroke-dasharray=${Math.max(0, len - 1.2) + " " + c} stroke-dashoffset=${-off}/>`;
          off += len;
          return el;
        })}
      </svg>`;
    }

    /* Sohbet akışındaki iş bloğu: başlık + süre, bölümlü çubuk, canlı adım satırı (dokununca adımlar açılır) */
    function WorkTrail({ run }) {
      const id = run?.id;
      const [open, setOpen] = useState(false);
      useEffect(() => { if (id) publish(run); });
      useTick(!!run?.running);
      if (!run || (!run.entries?.length && !run.running && !run.label)) return null;
      const t = trailText(run);
      const m = panelModel(run);
      const [stateLabel] = STATE[t.state];
      const sec = elapsedOf(run);
      const entries = (run.entries || []).filter((e) => e && e.text);
      const cur = m.current || entries.at(-1) || null;
      const kind = t.state === "running" ? kindOf(cur || {}) : t.state === "failed" ? "check" : "check";
      const glyphState = t.state === "running" ? "running" : t.state;
      const verb = t.state === "running" ? KINDS[kindOf(cur || {})].verb : stateLabel;
      const tasks = Array.isArray(run.tasks) && run.tasks.length ? run.tasks : null;
      const tp = tasks ? taskProgress(taskSegmentsOf(tasks, t.state)) : null;
      const title = (tp?.current && t.state === "running" ? tp.current.label : "") || run.title || (t.state === "running" ? "Çalışıyor" : stateLabel);
      const listId = "gm-trail-steps-" + String(id).replace(/[^a-z0-9_-]/gi, "");
      return html`<div class="gm-trail" data-state=${t.state}>
        <div class="gm-trail-head">
          <b class="gm-trail-title" title=${title}>${title}</b>
          <span class="gm-trail-meta">${tp ? html`<span class="gm-trail-of">${tp.done}/${tp.total}</span>` : t.steps ? t.steps + " adım" : ""}${sec !== null ? html`<time>${duration(sec)}</time>` : ""}</span>
          <button type="button" class="gm-trail-open" aria-label=${"Çalışma panelinde aç: " + t.label} title="Çalışma panelinde aç" onClick=${() => open_(id)}>
            <${Icon} n="panelR" s=${15}/>
          </button>
        </div>
        ${tasks ? html`<${TaskBar} tasks=${tasks} runState=${t.state}/>` : html`<${FlowBar} model=${m}/>`}
        <button type="button" class="gm-trail-row" aria-expanded=${open} aria-controls=${listId} onClick=${() => setOpen((v) => !v)}>
          <${FlowGlyph} kind=${kind} state=${glyphState} size=${18}/>
          <span class=${"gm-trail-txt" + (t.state === "running" ? " gm-wp-shimmer" : "")} role=${t.state === "running" ? "status" : undefined}>${t.label}</span>
          ${verb !== t.label && html`<span class="gm-trail-verb" data-kind=${kindOf(cur || {})}>${verb}${t.state === "running" ? html`<i class="gm-dots" aria-hidden="true"><i></i><i></i><i></i></i>` : ""}</span>`}
          <${Icon} n=${open ? "chevDown" : "chevRight"} s=${14}/>
        </button>
        ${open && html`<ol class="gm-trail-steps" id=${listId}>
          ${entries.slice(-10).map((e) => html`<li key=${String(e.id ?? e.text)} data-status=${e.status || "completed"}>
            <${FlowGlyph} kind=${kindOf(e)} state=${e.status === "running" ? "running" : e.status === "failed" ? "failed" : "done"} size=${15}/>
            <span>${e.text}${e.detail && !String(e.text).includes(e.detail) ? html` <code>${e.detail}</code>` : ""}</span>
          </li>`)}
          ${entries.length > 10 && html`<li class="gm-trail-more"><button type="button" onClick=${() => open_(id)}>Tüm ${entries.length} adımı panelde gör</button></li>`}
        </ol>`}
      </div>`;
    }
    const open_ = (id) => open(id);

    function PhaseBlock({ phase, openDefault }) {
      const [stateLabel] = STATE[phase.state] || STATE.done;
      return html`<details class="gm-wp-phase" data-state=${phase.state} data-kind=${phase.id} open=${openDefault}>
        <summary>
          <span class="gm-wp-node"><${FlowGlyph} kind=${phase.id} state=${phase.state} size=${18}/></span>
          <span class="gm-wp-phase-t"><b>${phase.name}</b><small>${phase.explain}</small></span>
          <span class="gm-wp-phase-n" aria-label=${phase.items.length + " adım, " + stateLabel}>${phase.items.length}</span>
        </summary>
        <ol>${phase.items.map((item) => html`<li key=${item.id} data-status=${item.status}>
          <span>${item.text}</span>${item.detail && html`<small>${item.detail}</small>`}
        </li>`)}</ol>
      </details>`;
    }

    /* Sağ paneldeki "Çalışma" sekmesi */
    function WorkPanelView({ onOpenTab }) {
      const s = useStore();
      const run = s.selected;
      useTick(!!run?.running);
      if (!run) return html`<section class="gm-wp gm-wp-empty" aria-label="Çalışma">
        <div class="gm-wp-empty-art" aria-hidden="true">
          ${FLOW.map((k) => html`<${FlowGlyph} key=${k} kind=${k} state="done" size=${22}/>`)}
        </div>
        <h2>Yapılan işler burada görünür</h2>
        <p>Sohbet, Stüdyo veya Kod Ajanı'na bir iş verdiğinde adımlar, açıklamaları ve sonuç bu panelde akar. Sohbet alanın sade kalır.</p>
        <${AutoToggle} auto=${s.auto}/>
      </section>`;
      const m = panelModel(run);
      const [stateLabel, stateIcon] = STATE[m.state];
      const sec = elapsedOf(run);
      const curKind = kindOf(m.current || {});
      const pct = progressOf(m);
      return html`<section class="gm-wp" aria-label="Çalışma" data-state=${m.state}>
        ${s.runs.length > 1 && html`<label class="gm-wp-pick"><span>İş</span>
          <select class="in s" aria-label="Gösterilecek iş" value=${run.id} onChange=${(e) => select(e.target.value)}>
            ${s.runs.map((r) => html`<option key=${r.id} value=${r.id}>${(r.running ? "● " : "") + (r.source ? r.source + " · " : "") + (r.title || "İş")}</option>`)}
          </select></label>`}
        <header class="gm-wp-head">
          <div class="gm-wp-meta">${run.source && html`<span class="gm-wp-src">${run.source}</span>`}${run.context && html`<small>${run.context}</small>`}</div>
          <h2>${run.title || "Çalışma"}</h2>
          <div class="gm-wp-status" role="status" aria-live="polite">
            <span class="gm-wp-pill" data-state=${m.state}><${Icon} n=${stateIcon} s=${13}/>${stateLabel}</span>
            ${sec !== null && html`<time aria-label="Geçen süre">${duration(sec)}</time>`}
            <span>${m.steps} adım</span>
            ${m.state === "running" && html`<span class="gm-wp-pct">%${pct}</span>`}
          </div>
        </header>

        <${FlowBar} model=${m} labels=${true}/>
        ${Array.isArray(run.tasks) && run.tasks.length > 0 && html`<section class="gm-wp-tasks" aria-label="Yapılacaklar">
          <h3>Yapılacaklar <span>${(() => { const tp = taskProgress(taskSegmentsOf(run.tasks, m.state)); return tp.done + "/" + tp.total; })()}</span></h3>
          <${TaskBar} tasks=${run.tasks} runState=${m.state}/>
          <ol>${taskSegmentsOf(run.tasks, m.state).map((x) => html`<li key=${x.id} data-state=${x.state} data-kind=${x.kind}>
            <${FlowGlyph} kind=${x.kind} state=${x.state === "pending" || x.state === "skipped" ? "skipped" : x.state} size=${15}/>
            <span>${x.label}</span><small>${STATE_WORD[x.state]}</small>
          </li>`)}</ol>
        </section>`}

        ${m.state === "running" && html`<div class="gm-wp-now" data-kind=${curKind}>
          <span class="gm-wp-now-glyph"><${FlowGlyph} kind=${curKind} state="running" size=${30}/></span>
          <div class="gm-wp-now-body">
            <small>Şu an · ${KINDS[curKind].verb}</small>
            <b class="gm-wp-shimmer">${m.current?.text || run.label || "Sıradaki adım hazırlanıyor"}</b>
            ${m.current?.detail && m.current.detail !== m.current.text && html`<span>${m.current.detail}</span>`}
          </div>
        </div>`}

        ${m.state !== "running" && html`<div class="gm-wp-sum">
          ${m.phases.length > 0 && html`<${PhaseRing} model=${m}/>`}
          <div>
            <small>Özet</small><p>${m.summary}</p>
            ${run.result && html`<p class="gm-wp-result">${run.result}</p>`}
            ${run.next && html`<p class="gm-wp-next"><b>Sonraki adım:</b> ${run.next}</p>`}
          </div>
        </div>`}

        <dl class="gm-wp-stats">
          <div><dt>Adım</dt><dd>${m.steps}</dd></div>
          <div><dt>Dosya</dt><dd>${m.files.length}</dd></div>
          <div><dt>Süre</dt><dd>${sec !== null ? duration(sec) : "—"}</dd></div>
        </dl>

        ${m.phases.length > 0 ? html`<div class="gm-wp-phases" aria-label="Aşamalar">
          ${m.phases.map((p, i) => html`<${PhaseBlock} key=${p.id + ":" + run.id} phase=${p} openDefault=${p.state !== "done" || i === m.phases.length - 1}/>`)}
        </div>` : html`<p class="gm-wp-muted">${m.state === "running" ? "İlk adım başlıyor…" : "Bu iş için adım kaydı yok."}</p>`}

        ${m.files.length > 0 && html`<section class="gm-wp-out" aria-label="Değişen dosyalar">
          <h3>Değişen dosyalar</h3>
          <ul class="gm-wp-files">${m.files.map((f) => html`<li key=${f}><${Icon} n="file" s=${13}/><code>${f}</code></li>`)}</ul>
        </section>`}

        ${(run.links || []).length > 0 && html`<section class="gm-wp-out" aria-label="Çıktılar">
          <h3>Çıktılar</h3>
          <ul>${run.links.map((l) => html`<li key=${l.url || l.tab}>${l.url
            ? html`<a href=${l.url} target="_blank" rel="noopener noreferrer"><${Icon} n="external" s=${13}/>${l.label}</a>`
            : html`<button type="button" onClick=${() => onOpenTab?.(l.tab)}><${Icon} n=${l.icon || "eye"} s=${13}/>${l.label}</button>`}</li>`)}</ul>
        </section>`}

        <${AutoToggle} auto=${s.auto}/>
      </section>`;
    }

    function AutoToggle({ auto: on }) {
      return html`<label class="gm-wp-auto"><input type="checkbox" checked=${on} onChange=${(e) => setAuto(e.target.checked)}/>
        <span>İş başlayınca bu paneli otomatik aç</span></label>`;
    }

    /* Sekme düğmesindeki canlı nokta için */
    function useWorkBusy() { return useStore().busy; }

    return { WorkTrail, WorkPanelView, useWorkBusy, FlowGlyph, FlowBar, PhaseRing, TaskBar };
  }

  global.GitmappWorkPanel = { makeComponents, store, panelModel, phaseOf, trailText, runState, duration, kindOf, segmentsOf, progressOf, KINDS, taskSegmentsOf, taskProgress, taskKind };
})(typeof window !== "undefined" ? window : globalThis);
