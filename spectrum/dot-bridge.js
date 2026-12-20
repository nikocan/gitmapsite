(function () {
  "use strict";

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let activeRun = null;

  function ensureOverlays() {
    let cursor = document.getElementById("gm-dot-cursor");
    if (!cursor) {
      cursor = document.createElement("div");
      cursor.id = "gm-dot-cursor";
      cursor.className = "gm-dot-cursor";
      cursor.setAttribute("aria-hidden", "true");
      cursor.innerHTML = '<span class="gm-dot-cursor-dot"></span><span class="gm-dot-cursor-tag"></span>';
      document.body.appendChild(cursor);
    }
    let bar = document.getElementById("gm-dot-control-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "gm-dot-control-bar";
      bar.className = "gm-dot-control-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML = '<span class="gm-dot-control-pulse" aria-hidden="true"></span><span class="gm-dot-control-text">Gitmapp Asistan çalışıyor…</span><button type="button" class="btn g s" id="gm-dot-control-stop">Durdur</button>';
      document.body.appendChild(bar);
      bar.querySelector("#gm-dot-control-stop")?.addEventListener("click", () => stop());
    }
    return { cursor, bar };
  }

  function clearHighlight() {
    document.querySelectorAll(".gm-dot-target-ring").forEach((el) => el.classList.remove("gm-dot-target-ring"));
  }

  function hideOverlays() {
    clearHighlight();
    const cursor = document.getElementById("gm-dot-cursor");
    const bar = document.getElementById("gm-dot-control-bar");
    if (cursor) cursor.classList.remove("on");
    if (bar) bar.classList.remove("on");
  }

  function stop() {
    if (activeRun) activeRun.aborted = true;
    activeRun = null;
    hideOverlays();
  }

  async function moveCursorTo(el, label, run) {
    const { cursor, bar } = ensureOverlays();
    const tag = cursor.querySelector(".gm-dot-cursor-tag");
    const barText = bar.querySelector(".gm-dot-control-text");
    if (tag) tag.textContent = label || "Asistan";
    if (barText) barText.textContent = "Asistan › " + (label || "Ekranda ilerliyor");
    bar.classList.add("on");
    if (!el) return;

    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center", inline: "nearest" });
    await wait(reduced ? 40 : 260);
    if (run.aborted) return;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (run.aborted || !el.isConnected) return;

    const r = el.getBoundingClientRect();
    const x = Math.max(16, Math.min(window.innerWidth - 32, r.left + Math.min(r.width * 0.5, 140)));
    const y = Math.max(16, Math.min(window.innerHeight - 32, r.top + Math.min(r.height * 0.5, 36)));
    cursor.style.transition = reduced ? "none" : "transform 0.36s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease";
    cursor.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    cursor.classList.add("on");
    clearHighlight();
    el.classList.add("gm-dot-target-ring");
    await wait(reduced ? 80 : 420);
  }

  async function runActions(actions, onStep, handlers = {}) {
    if (!Array.isArray(actions) || !actions.length) return;
    stop();
    const run = { aborted: false };
    activeRun = run;
    const { bar } = ensureOverlays();
    bar.classList.add("on");

    try {
      for (const act of actions) {
        if (run.aborted) break;
        const label = act.label || "İşlem";
        if (typeof onStep === "function") onStep(act);

        if (act.type === "navigate" && act.view) {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (window.GitmappNight) {
            if (!await window.GitmappNight.navigate(act.view)) {
              if (!run.aborted) window.dispatchEvent(new CustomEvent("gm:toast",{detail:"Ekran açılamadı. Açık işlem ve erişim iznini kontrol et."}));
              return false;
            }
          } else {
            location.hash = "#" + act.view;
            await wait(360);
          }
        } else if (act.type === "start_new_project" && typeof handlers.startNewProject === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.startNewProject(act);
          await wait(360);
        } else if (act.type === "studio_control" && typeof handlers.studioControl === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.studioControl(act);
          await wait(320);
        } else if (act.type === "approve_pending" && typeof handlers.approvePending === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.approvePending(act);
          await wait(240);
        } else if (act.type === "open_spatial_window" && act.window) {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (!document.querySelector(".gm-dot-spatial")) {
            window.dispatchEvent(new CustomEvent("gm:dot-call", {
              detail: { panel: "call", autoVoice: false, advanced: true, layout: act.layout || (act.focus ? "wide" : "orbit"), window: act.window, focus: !!act.focus }
            }));
            await wait(320);
          }
          window.dispatchEvent(new CustomEvent("gm:dot-spatial-window", { detail: { id: act.window, focus: !!act.focus, ...(act.layout ? { layout: act.layout } : {}) } }));
          await wait(260);
        } else if (act.type === "set_spatial_layout" && act.layout) {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (!document.querySelector(".gm-dot-spatial")) {
            window.dispatchEvent(new CustomEvent("gm:dot-call", {
              detail: { panel: "call", autoVoice: false, advanced: true, layout: act.layout, ...(act.window ? { window: act.window, focus: act.layout === "wide" } : {}) }
            }));
            await wait(320);
          }
          window.dispatchEvent(new CustomEvent("gm:dot-spatial-layout", { detail: { layout: act.layout, window: act.window || "" } }));
          await wait(260);
        } else if (act.type === "generate_visual" && act.prompt) {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          const nb3 = {
            prompt: act.prompt,
            model: act.model || "auto",
            aspect: act.aspect || "16:9",
            style: act.style || "spatial",
            background: act.background || "AUTO",
            resolution: act.resolution || "2K",
            task: act.task || "GENERATE"
          };
          if (!document.querySelector(".gm-dot-spatial")) {
            window.dispatchEvent(new CustomEvent("gm:dot-call", {
              detail: { panel: "call", autoVoice: false, advanced: true, layout: "wide", window: "design", focus: true, nb3 }
            }));
            await wait(360);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-nb3-generate", { detail: nb3 }));
            await wait(260);
          }
        } else if (act.type === "run_ops_scan" && typeof handlers.runOpsScan === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.runOpsScan(act);
          await wait(260);
        } else if (act.type === "personal_agent_autopilot") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (typeof handlers.personalAgentAutopilot === "function") {
            await handlers.personalAgentAutopilot(act);
          } else {
            location.hash = "#dot-fabrika?sekme=telefon";
          }
          await wait(320);
        } else if (act.type === "personal_agent_download") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (typeof handlers.personalAgentDownload === "function") {
            await handlers.personalAgentDownload(act);
          } else {
            location.hash = "#dot-fabrika?sekme=telefon";
          }
          await wait(320);
        } else if (act.type === "admin_command_output") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          try { window.__gmLastAdminOutput = act; } catch {}
          if (typeof handlers.adminCommandOutput === "function") {
            await handlers.adminCommandOutput(act);
          }
          window.dispatchEvent(new CustomEvent("gm:admin-command-output", { detail: act }));
          await wait(240);
        } else if (act.type === "fleet_agent_select" && act.agentId) {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          try { window.__gmSelectedFleetAgent = { id: act.agentId, name: act.agentName || "" }; } catch {}
          if (typeof handlers.fleetAgentSelect === "function") {
            await handlers.fleetAgentSelect(act);
          }
          window.dispatchEvent(new CustomEvent("gm:admin-fleet-select", { detail: act }));
          await wait(240);
        } else if (act.type === "open_publish_drawer") {
          const pubBtn = document.querySelector(".ws-head .wh-pub");
          const pubVisible = pubBtn && !pubBtn.disabled && !!(pubBtn.offsetWidth || pubBtn.offsetHeight || pubBtn.getClientRects?.().length);
          if (pubVisible) {
            await moveCursorTo(pubBtn, label, run);
            if (!run.aborted) pubBtn.click();
          } else {
            window.dispatchEvent(new CustomEvent("gm:open-publish-drawer", {
              detail: { domain: act.domain || "" }
            }));
          }
          await wait(300);
        } else if (act.type === "create_branch" && typeof handlers.createBranch === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.createBranch(act);
          await wait(260);
        } else if (act.type === "switch_branch" && typeof handlers.switchBranch === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.switchBranch(act);
          await wait(260);
        } else if (act.type === "open_pr" && typeof handlers.openPr === "function") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          await handlers.openPr(act);
          await wait(280);
        } else if (act.type === "open_canvas" || act.type === "web_search" || act.type === "branch_inspect") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          const tab = act.type === "web_search" ? "web" : act.type === "branch_inspect" ? "branches" : (act.tab || "design");
          if (act.type === "web_search" && typeof handlers.webSearch === "function") {
            await handlers.webSearch(act);
          } else {
            window.dispatchEvent(new CustomEvent("gm:dot-open", {
              detail: { canvas: tab, query: act.query || act.url || "", appId: act.appId || "", mode: act.mode || "web" }
            }));
          }
          await wait(280);
        } else if (act.type === "open_web_capture" || act.type === "github_research" || act.type === "image_research") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          const mode = act.type === "github_research" ? "github" : act.type === "image_research" ? "images" : (act.mode || "all");
          if (typeof handlers.openWebCapture === "function") {
            await handlers.openWebCapture({ ...act, mode });
          } else {
            window.dispatchEvent(new CustomEvent("gm:open-web-capture", {
              detail: { mode, query: act.query || "", url: act.url || "", repo: act.repo || "", path: act.path || "" }
            }));
          }
          await wait(260);
        } else if (act.type === "capture_to_studio") {
          const barText = bar.querySelector(".gm-dot-control-text");
          if (barText) barText.textContent = "Asistan › " + label;
          if (typeof handlers.captureToStudio === "function") {
            await handlers.captureToStudio(act);
          } else if (typeof handlers.startNewProject === "function") {
            const caps = window.GitmappCaptureStore?.list?.() || [];
            const built = act.prompt || window.GitmappCaptureStore?.buildPrompt?.(caps, act.kind || "app") || "";
            if (built) await handlers.startNewProject({ prompt: built, kind: act.kind || "app" });
          }
          await wait(280);
        } else if ((act.type === "highlight" || act.type === "click") && act.selector) {
          let el = null;
          try { el = document.querySelector(act.selector); } catch {}
          if (el) {
            await moveCursorTo(el, label, run);
            if (!run.aborted && act.type === "click" && typeof el.click === "function") {
              el.click();
              await wait(240);
            }
          }
        } else if (act.type === "fill_studio_prompt" && act.text) {
          const ta = document.querySelector("textarea.gta");
          if (ta) {
            await moveCursorTo(ta, label, run);
            if (!run.aborted) {
              const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
              if (setter) setter.call(ta, act.text);
              else ta.value = act.text;
              ta.dispatchEvent(new Event("input", { bubbles: true }));
              ta.focus({ preventScroll: true });
            }
          }
        }
      }
      if (actions.some(a=>a.type!=="navigate")) await wait(700);
      return !run.aborted;
    } finally {
      if (activeRun === run) {
        activeRun = null;
        hideOverlays();
      }
    }
  }

  window.GitmappDotBridge = { runActions, stop };
})();
