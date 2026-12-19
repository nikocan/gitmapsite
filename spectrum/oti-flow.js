/* Gitmapp v9.36.0 — Oti Akışı
 * 1) Sohbette görsel/web çıktı gelince sağ paneli kendiliğinden açar; iş sürerken Akış'ı, bitince Önizleme'yi gösterir.
 * 2) Yeni sohbette prompt altında "Sıradaki işler": proje, PR, dal, GitHub Actions ve kişisel asistan durumundan çıkar;
 *    dokununca öneri prompt alanına yazılır, gönderilmez.
 * 3) Başarılı işlerde neşeli kutlama (hareket azaltıldığında sabit rozet).
 * Saf işlevler (detectVisual, buildNextTasks) tarayıcı dışı testlerde de çalışır.
 */
(function (global) {
  "use strict";
  const PREF_KEY = "gm.oti.autoPanel";
  const MAX_TASKS = 4;

  /* ---------- Saf işlevler ---------- */
  const clip = (value, max) => {
    const s = String(value ?? "").replace(/\s+/g, " ").trim();
    return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
  };

  // Yanıttaki tam HTML belgesini veya görseli bulur. Kod parçacıkları (yalnız <div> vb.) çıktı sayılmaz.
  function detectVisual(text) {
    const src = String(text || "");
    for (const m of src.matchAll(/```(?:html|htm)?[ \t]*\n([\s\S]*?)```/gi)) {
      const body = m[1].trim();
      if (body.length >= 80 && /<!doctype html|<html[\s>]|<body[\s>]/i.test(body)) {
        const title = (body.match(/<title[^>]*>([^<]{1,80})<\/title>/i) || [])[1];
        return { kind: "html", html: body, title: clip(title || "Sohbet çıktısı", 80) };
      }
    }
    const svg = src.match(/```svg[ \t]*\n([\s\S]*?)```/i);
    if (svg && /<svg[\s>]/i.test(svg[1])) {
      return { kind: "html", html: "<!doctype html><html><body style=\"margin:0;display:grid;place-items:center;min-height:100vh\">" + svg[1].trim() + "</body></html>", title: "Sohbet çizimi" };
    }
    const img = src.match(/!\[([^\]]{0,80})\]\((https:\/\/[^\s)]+|data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)\)/i);
    if (img) return { kind: "image", url: img[2], title: clip(img[1] || "Sohbet görseli", 80) };
    return null;
  }

  // Sıradaki işler: en acil olandan başlayarak en fazla 4 öneri. Her öneri prompt alanına yazılacak metni taşır.
  function buildNextTasks(ctx = {}) {
    const tasks = [];
    const add = (task) => { if (tasks.length < 12 && !tasks.some((t) => t.id === task.id)) tasks.push(task); };
    const repo = clip(ctx.repo, 120);
    const project = ctx.project || null;
    const runs = Array.isArray(ctx.runs) ? ctx.runs : [];
    const pulls = (Array.isArray(ctx.pulls) ? ctx.pulls : []).filter((p) => p && p.state !== "closed" && !p.merged);
    const branches = Array.isArray(ctx.branches) ? ctx.branches : [];
    const agents = Array.isArray(ctx.agents) ? ctx.agents : [];
    const approvals = Array.isArray(ctx.approvals) ? ctx.approvals : [];

    const failed = runs.find((r) => r && r.conclusion === "failure");
    if (failed && repo) add({
      id: "ci:" + (failed.id || failed.name), kind: "fix", icon: "alert", tone: "failed",
      title: "Başarısız testi düzelt", detail: clip(`${failed.name || "İş akışı"}${failed.branch ? " · " + failed.branch : ""}`, 70),
      prompt: `${repo} deposunda başarısız olan “${clip(failed.name || "İş akışı", 60)}” iş akışını${failed.branch ? " (" + clip(failed.branch, 60) + " dalı)" : ""} incele, hatanın nedenini bul ve düzeltmeyi ayrı bir dalda PR olarak hazırla.`
    });
    if (project && (project.error || project.issueCount > 0)) add({
      id: "project:issues", kind: "fix", icon: "wrench", tone: "waiting",
      title: project.issueCount > 0 ? `Önizlemedeki ${project.issueCount} sorunu düzelt` : "Son hatayı düzelt",
      detail: clip(project.firstIssue || project.error || project.title, 70),
      prompt: `“${clip(project.title || "Açık proje", 60)}” projesindeki sorunları düzelt${project.firstIssue ? ": " + clip(project.firstIssue, 160) : ""}. Düzeltmeden sonra telefonda ve masaüstünde kontrol et.`
    });
    if (project && project.awaiting) add({
      id: "project:review", kind: "review", icon: "eye", tone: "waiting",
      title: "Bekleyen değişikliği gözden geçir", detail: clip(project.title, 70),
      prompt: `“${clip(project.title || "Açık proje", 60)}” projesinde onayımı bekleyen değişikliği özetle ve neyi kontrol etmem gerektiğini söyle.`
    });
    const pr = pulls.find((p) => !p.draft) || pulls[0];
    if (pr && repo) add({
      id: "pr:" + pr.number, kind: "review", icon: "branch", tone: "running",
      title: `#${pr.number} PR’ını incele`, detail: clip(pr.title, 70),
      prompt: `${repo} deposundaki #${pr.number} “${clip(pr.title, 90)}” PR’ını incele: değişiklikleri özetle, test durumunu kontrol et ve birleştirmeye hazır olup olmadığını söyle.`
    });
    const withPr = new Set(pulls.map((p) => p.head));
    const loose = branches.find((b) => b && b.name && !b.isDefault && !b.protected && !withPr.has(b.name));
    if (loose && repo) add({
      id: "branch:" + loose.name, kind: "ship", icon: "branch", tone: "running",
      title: "Dal için PR aç", detail: clip(loose.name, 70),
      prompt: `${repo} deposundaki “${clip(loose.name, 80)}” dalında neler değiştiğini özetle ve bu dal için açıklamalı bir PR hazırla.`
    });
    const pendingByAgent = new Map();
    for (const a of approvals) if (a && a.agentId) pendingByAgent.set(a.agentId, (pendingByAgent.get(a.agentId) || 0) + 1);
    for (const agent of agents.slice(0, 2)) {
      if (!agent || !agent.name) continue;
      const name = clip(agent.name, 40);
      const waiting = pendingByAgent.get(agent.id) || 0;
      if (waiting) add({
        id: "agent:approvals:" + agent.id, kind: "assistant", icon: "shield", tone: "waiting",
        title: `${name} ${waiting} onay bekliyor`, detail: "Asistanın senin kararını bekliyor",
        prompt: `${name} asistanımda bekleyen ${waiting} onayı bana tek tek özetle; hangisini onaylamam gerektiğini gerekçesiyle söyle.`
      });
      const mods = Array.isArray(agent.modules) ? agent.modules.length : 0;
      add({
        id: "agent:grow:" + agent.id, kind: "assistant", icon: "sparkles", tone: "done",
        title: `${name} asistanını geliştir`, detail: mods ? `${mods} modül · Oti yardım eder` : "İlk modülünü Oti ile kur",
        prompt: `${name} kişisel asistanımı birlikte geliştirelim. Mevcut ${mods ? mods + " modülüne" : "yapısına"} bakıp en çok işime yarayacak bir sonraki özelliği öner, planını çıkar ve onayımla uygulamaya başla.`
      });
    }
    if (project && project.hasDocument && !project.busy) add({
      id: "project:mobile", kind: "polish", icon: "phone", tone: "done",
      title: "Projeyi telefonda iyileştir", detail: clip(project.title, 70),
      prompt: `“${clip(project.title || "Açık proje", 60)}” projesini telefon görünümünde kontrol et: düğme boyutlarını, boşlukları ve taşmaları düzelt, akıcı geçişler ekle.`
    });
    if (!repo) add({
      id: "start:repo", kind: "start", icon: "github", tone: "done",
      title: "GitHub deposunu bağla", detail: "PR, dal ve testleri Oti takip etsin",
      prompt: "GitHub depomu Gitmapp’e bağlamama yardım et; ardından açık PR’ları, dalları ve testleri birlikte takip edelim."
    });
    add({
      id: "start:new", kind: "start", icon: "plus", tone: "done",
      title: "Yeni bir fikir başlat", detail: "Uygulama, site veya oyun",
      prompt: "Yeni bir uygulama fikrim var. Önce bana 3 kısa soru sor, sonra planı çıkar ve önizlemeyle başlayalım: "
    });
    return tasks.slice(0, MAX_TASKS);
  }

  const api = { PREF_KEY, detectVisual, buildNextTasks };
  global.GitmappOtiFlow = api;
  if (!global.document || !global.addEventListener) return;

  /* ---------- Tercih ---------- */
  const readPref = () => { try { return global.localStorage.getItem(PREF_KEY) !== "0"; } catch { return true; } };
  api.autoPanel = readPref;
  api.setAutoPanel = (on) => { try { global.localStorage.setItem(PREF_KEY, on ? "1" : "0"); } catch {} };

  /* ---------- Sağ panel akışı ---------- */
  const wide = () => global.matchMedia?.("(min-width:960px)").matches ?? true;
  const reducedMotion = () => global.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  let panelOpen = false, flowTabByUs = false;
  global.addEventListener("gm:right-panel-state", (e) => {
    panelOpen = !!e.detail?.open;
    if (!panelOpen) flowTabByUs = false;
  });
  const magic = (detail) => { try { global.dispatchEvent(new CustomEvent("gm:magic-panel", { detail })); } catch {} };
  const track = (query) => { try { global.dispatchEvent(new CustomEvent("gm:track", { detail: { name: "oti_flow", meta: { query } } })); } catch {} };
  const studioView = () => /^#studio/.test(global.location?.hash || "");

  // İş başladı: geniş ekranda Akış sekmesini aç (telefonda sohbeti kapatmamak için açmaz).
  function workStarted(scope) {
    if (!readPref() || panelOpen || studioView() || !wide()) return;
    flowTabByUs = true;
    magic({ tab: "work", auto: true, conversationScope: scope });
    track("auto-flow");
  }
  // Çıktı hazır: panel kapalıysa Önizleme'yi aç; panel bizim açtığımız Akış'taysa Önizleme'ye geç.
  function outputReady(scope, reason) {
    if (!readPref() || studioView()) return;
    if (!panelOpen) magic({ tab: "output", auto: true, conversationScope: scope });
    else if (flowTabByUs) magic({ tab: "output" });
    else return;
    flowTabByUs = false;
    track("auto-output:" + reason);
  }
  api.workStarted = workStarted;
  api.outputReady = outputReady;

  // seven-pages.js sohbet yanıtı bittiğinde çağırır.
  api.onReply = ({ text, scope } = {}) => {
    const found = detectVisual(text);
    if (!found) return null;
    try {
      global.dispatchEvent(new CustomEvent("gm:preview-artifact", { detail: found.kind === "image"
        ? { kind: "image", url: found.url, title: found.title, item: { url: found.url, name: found.title } }
        : { kind: "html", html: found.html, title: found.title } }));
    } catch {}
    outputReady(scope, found.kind);
    return found;
  };

  // Stüdyo üretimi sohbetten tetiklendiğinde de aynı akış.
  global.addEventListener("gm:studio-run", (e) => {
    const run = e.detail?.run;
    if (!run) return;
    const scope = global.__gmConversation?.scope;
    if (run.status === "running") workStarted(scope);
    else if (run.status === "ok") {
      const hasOutput = !!(global.__gmStudio?.getPreviewHtml?.());
      if (hasOutput) outputReady(scope, "studio");
      if (hasOutput && !studioView()) celebrate({ title: "Önizleme hazır", detail: global.__gmStudio?.baslik || "" });
    }
  });

  // Kod Ajanı gibi uzun işlerde başarı kutlaması.
  const seen = new Map();
  function watchWork() {
    const store = global.GitmappWorkPanel?.store;
    if (!store) return false;
    store.subscribe(() => {
      for (const run of store.snapshot().runs) {
        const was = seen.get(run.id);
        seen.set(run.id, run.running);
        if (was === undefined && run.running && run.source === "Kod Ajanı") workStarted(run.conversationScope);
        if (was === true && !run.running && !run.failed && !run.stopped && run.source === "Kod Ajanı") {
          celebrate({ title: "Kod Ajanı işi bitirdi", detail: run.title || run.label || "" });
        }
      }
    });
    return true;
  }
  if (!watchWork()) global.addEventListener("DOMContentLoaded", watchWork, { once: true });
  global.addEventListener("gm:celebrate", (e) => celebrate(e.detail || {}));

  /* ---------- Kutlama ---------- */
  const COLORS = ["var(--sv3-acc,#ff4f7b)", "var(--spectrum-state-done,#8ec4ac)", "var(--spectrum-accent,#9cb8dc)", "#ffd166", "#c4b5fd"];
  let lastCelebration = 0;
  function celebrate({ title = "Hazır!", detail = "" } = {}) {
    const now = Date.now();
    if (now - lastCelebration < 1500 || !global.document.body) return;
    lastCelebration = now;
    const doc = global.document;
    const host = doc.createElement("div");
    host.className = "oti-celebrate" + (reducedMotion() ? " is-still" : "");
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    const badge = doc.createElement("div");
    badge.className = "oti-celebrate-badge";
    badge.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" class="oti-c-ring"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" class="oti-c-check"/></svg>';
    const text = doc.createElement("span");
    const strong = doc.createElement("b");
    strong.textContent = clip(title, 48);
    text.appendChild(strong);
    if (detail) { const small = doc.createElement("small"); small.textContent = clip(detail, 60); text.appendChild(small); }
    badge.appendChild(text);
    host.appendChild(badge);
    if (!reducedMotion()) {
      for (let i = 0; i < 22; i++) {
        const bit = doc.createElement("i");
        bit.setAttribute("aria-hidden", "true");
        const angle = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 70 + Math.random() * 90;
        bit.style.setProperty("--dx", Math.round(Math.cos(angle) * dist) + "px");
        bit.style.setProperty("--dy", Math.round(Math.sin(angle) * dist * 0.75 - 30) + "px");
        bit.style.setProperty("--rot", Math.round(Math.random() * 540 - 270) + "deg");
        bit.style.setProperty("--delay", Math.round(Math.random() * 90) + "ms");
        bit.style.background = COLORS[i % COLORS.length];
        if (i % 3 === 0) bit.className = "is-dot";
        host.appendChild(bit);
      }
    }
    doc.body.appendChild(host);
    setTimeout(() => host.classList.add("is-leaving"), 2300);
    setTimeout(() => host.remove(), 2800);
    track("celebrate");
  }
  api.celebrate = celebrate;

  /* ---------- Sıradaki işler bileşeni ---------- */
  let lastContext = null;
  global.addEventListener("gm:workspace-context", (e) => { lastContext = e.detail || null; });
  const ok = (p) => p.then((v) => v, () => null);

  async function loadContext(request, user) {
    const mr = global.GitmappMultiRepo?.store?.getState?.() || {};
    const repo = mr.activeRepo || lastContext?.repo || "";
    const c = lastContext;
    const project = c && (c.hasDocument || c.title) ? {
      title: c.title || "", hasDocument: !!c.hasDocument, issueCount: Number(c.issueCount) || 0,
      firstIssue: c.firstIssue || "", error: c.error || "", awaiting: !!c.awaiting, busy: !!c.busy
    } : null;
    if (!user) return { repo: "", project };
    const q = encodeURIComponent(repo);
    const [pulls, actions, branches, factory] = await Promise.all([
      repo ? ok(request("GET", "/api/me/github/pulls?repo=" + q)) : null,
      repo ? ok(request("GET", "/api/me/github/actions?repo=" + q)) : null,
      repo ? ok(request("GET", "/api/me/github/branches?repo=" + q)) : null,
      ok(request("GET", "/api/dot-factory/state"))
    ]);
    return {
      repo, project,
      pulls: pulls?.pulls || [], runs: actions?.runs || [], branches: branches?.branches || [],
      agents: factory?.agents || [], approvals: factory?.approvals || []
    };
  }

  api.makeComponents = ({ React, html, Icon, api: request }) => {
    const { useEffect, useState } = React;
    function NextTasks({ visible, user, onPick }) {
      const [tasks, setTasks] = useState(() => buildNextTasks({ project: null }));
      const [loading, setLoading] = useState(false);
      useEffect(() => {
        if (!visible) return;
        let alive = true;
        setLoading(true);
        loadContext(request, user).then((ctx) => { if (alive) setTasks(buildNextTasks(ctx)); })
          .catch(() => {}).finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
      }, [visible, user?.id]);
      if (!visible || !tasks.length) return null;
      return html`<section class=${"oti-next" + (loading ? " is-loading" : "")} aria-label="Sıradaki işler">
        <h2 class="oti-next-h">Sıradaki işler</h2>
        <ul role="list">
          ${tasks.map((task, i) => html`<li key=${task.id} style=${{ "--i": i }}>
            <button type="button" class="oti-next-item" data-tone=${task.tone} data-kind=${task.kind}
              onClick=${() => { onPick?.(task.prompt); track("next-task:" + task.kind); }}>
              <span class="oti-next-ic" aria-hidden="true"><${Icon} n=${task.icon} s=${16}/></span>
              <span class="oti-next-tx"><b>${task.title}</b>${task.detail && html`<small>${task.detail}</small>`}</span>
              <span class="oti-next-go" aria-hidden="true"><${Icon} n="arrowUp" s=${14}/></span>
            </button>
          </li>`)}
        </ul>
      </section>`;
    }
    return { NextTasks };
  };
})(typeof window !== "undefined" ? window : globalThis);
