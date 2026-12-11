/* Gitmapp v6.108.0 — Çalışma paneli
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

    /* Sohbet akışındaki tek satır: işin özeti + "Çalışma paneli" kısayolu. Aynı zamanda işi panele yayınlar. */
    function WorkTrail({ run }) {
      const id = run?.id;
      useEffect(() => { if (id) publish(run); });
      useTick(!!run?.running);
      if (!run || (!run.entries?.length && !run.running && !run.label)) return null;
      const t = trailText(run);
      const [stateLabel, icon] = STATE[t.state];
      const sec = elapsedOf(run);
      return html`<div class="gm-trail" data-state=${t.state}>
        <button type="button" class="gm-trail-btn" aria-label=${"Çalışma panelinde aç: " + t.label} onClick=${() => open(id)}>
          <span class="gm-trail-ic" aria-hidden="true"><${Icon} n=${icon} s=${14}/></span>
          <span class="gm-trail-txt" role=${t.state === "running" ? "status" : undefined}><b>${stateLabel}</b> <span>${t.label}</span></span>
          <small>${[t.steps ? t.steps + " adım" : "", duration(sec)].filter(Boolean).join(" · ")}</small>
          <span class="gm-trail-go">Çalışma paneli<${Icon} n="chevRight" s=${13}/></span>
        </button>
      </div>`;
    }

    function PhaseBlock({ phase, openDefault }) {
      const [stateLabel, stateIcon] = STATE[phase.state];
      return html`<details class="gm-wp-phase" data-state=${phase.state} open=${openDefault}>
        <summary>
          <span class="gm-wp-phase-ic" aria-hidden="true"><${Icon} n=${phase.state === "done" ? phase.icon : stateIcon} s=${15}/></span>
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
        <${Icon} n="list" s=${26}/>
        <h2>Yapılan işler burada görünür</h2>
        <p>Sohbet, Stüdyo veya Kod Ajanı'na bir iş verdiğinde adımlar, açıklamaları ve sonuç bu panelde akar. Sohbet alanın sade kalır.</p>
        <${AutoToggle} auto=${s.auto}/>
      </section>`;
      const m = panelModel(run);
      const [stateLabel, stateIcon] = STATE[m.state];
      const sec = elapsedOf(run);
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
          </div>
        </header>

        ${m.state === "running" && html`<div class="gm-wp-now">
          <span class="gm-wp-now-dot" aria-hidden="true"></span>
          <div class="gm-wp-now-body">
            <small>Şu an</small>
            <b class="gm-wp-shimmer">${m.current?.text || run.label || "Sıradaki adım hazırlanıyor"}</b>
            ${m.current?.detail && m.current.detail !== m.current.text && html`<span>${m.current.detail}</span>`}
          </div>
        </div>`}

        ${m.state !== "running" && html`<div class="gm-wp-sum">
          <small>Özet</small><p>${m.summary}</p>
          ${run.result && html`<p class="gm-wp-result">${run.result}</p>`}
          ${run.next && html`<p class="gm-wp-next"><b>Sonraki adım:</b> ${run.next}</p>`}
        </div>`}

        ${m.phases.length > 0 ? html`<div class="gm-wp-phases" aria-label="Aşamalar">
          ${m.phases.map((p, i) => html`<${PhaseBlock} key=${p.id + ":" + run.id} phase=${p} openDefault=${p.state !== "done" || i === m.phases.length - 1}/>`)}
        </div>` : html`<p class="gm-wp-muted">${m.state === "running" ? "İlk adım başlıyor…" : "Bu iş için adım kaydı yok."}</p>`}

        ${m.files.length > 0 && html`<section class="gm-wp-out" aria-label="Değişen dosyalar">
          <h3>Değişen dosyalar</h3>
          <ul>${m.files.map((f) => html`<li key=${f}><${Icon} n="file" s=${13}/><code>${f}</code></li>`)}</ul>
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

    return { WorkTrail, WorkPanelView, useWorkBusy };
  }

  global.GitmappWorkPanel = { makeComponents, store, panelModel, phaseOf, trailText, runState, duration };
})(typeof window !== "undefined" ? window : globalThis);
