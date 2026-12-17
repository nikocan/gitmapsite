/* Gitmapp v9.6.0 — GitHub Çalışma Alanı Paneli (Dallar, Pull Requests, GitHub Actions) & Sağ Kenar İkonu */
window.GitmappGithubPanel = function ({ React, html, Icon, api, copyText, toast }) {
  const { useState, useEffect, useRef, useMemo } = React;

  const relTime = (iso) => {
    if (!iso) return "";
    const ts = typeof iso === "number" ? iso : Date.parse(iso);
    if (!Number.isFinite(ts)) return "";
    const diff = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (diff < 60) return "az önce";
    if (diff < 3600) return Math.floor(diff / 60) + " dk önce";
    if (diff < 86400) return Math.floor(diff / 3600) + " sa önce";
    return Math.floor(diff / 86400) + " gün önce";
  };

  const statusMeta = (status, conclusion) => {
    if (status && status !== "completed") return { tone: "warn", label: "Çalışıyor", glyph: "clock", spin: true };
    if (["success", "neutral", "skipped"].includes(conclusion)) return { tone: "ok", label: "Başarılı", glyph: "check", spin: false };
    if (["failure", "timed_out", "action_required"].includes(conclusion)) return { tone: "err", label: "Başarısız", glyph: "x", spin: false };
    if (conclusion === "cancelled") return { tone: "", label: "İptal", glyph: "x", spin: false };
    return { tone: "", label: conclusion || status || "Bekliyor", glyph: "clock", spin: false };
  };

  function GithubEdgeTrigger({
    open,
    hidden,
    onToggle,
    autoPanel,
    onAutoHoverOpen,
    summary
  }) {
    const hoverTimer = useRef(null);
    const openPrs = Number(summary?.openPrs || 0);
    const runningActions = Number(summary?.runningActions || 0);
    const failedActions = Number(summary?.failedActions || 0);
    const badgeCount = runningActions > 0 ? runningActions : openPrs;
    const tone = runningActions > 0 ? "warn" : failedActions > 0 ? "err" : summary?.hasActions ? "ok" : autoPanel ? "auto" : "";

    function onEnter() {
      if (!autoPanel || open || hidden) return;
      if (!window.matchMedia?.("(min-width: 1100px) and (hover: hover)")?.matches) return;
      clearTimeout(hoverTimer.current);
      hoverTimer.current = setTimeout(() => {
        onAutoHoverOpen?.();
      }, 220);
    }

    function onLeave() {
      clearTimeout(hoverTimer.current);
    }

    useEffect(() => () => clearTimeout(hoverTimer.current), []);

    return html`
      <button
        type="button"
        class=${"gm-gh-edge-trigger" + (open || hidden ? " is-hidden" : "")}
        aria-expanded=${!!open}
        aria-label=${"GitHub panelini aç veya kapat" + (autoPanel ? " (otomatik aç/kapa etkin)" : "")}
        title=${"GitHub: Dallar, Pull Requests & Actions (Ctrl/⌘+Shift+G)" + (autoPanel ? " · Otomatik aç/kapa açık" : "")}
        onClick=${onToggle}
        onMouseEnter=${onEnter}
        onMouseLeave=${onLeave}
      >
        <svg class="gm-gh-edge-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="7.5" cy="6.2" r="2.1" stroke="currentColor" stroke-width="1.7"/>
          <circle cx="7.5" cy="17.8" r="2.1" stroke="currentColor" stroke-width="1.7"/>
          <circle cx="15.6" cy="10.2" r="2.1" stroke="currentColor" stroke-width="1.7"/>
          <path d="M7.5 8.4v7.2M15.6 12.3c0 2.7-2.6 3.9-8.1 3.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
          <path class="gm-gh-edge-chev" d="M20.8 9.2L18 12l2.8 2.8" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="gm-gh-edge-dot" data-tone=${tone} aria-hidden="true"></span>
        ${badgeCount > 0 && html`<span class="gm-gh-edge-count">${badgeCount > 99 ? "99+" : badgeCount}</span>`}
        ${autoPanel && html`<span class="gm-gh-edge-auto">Oto</span>`}
      </button>
    `;
  }

  function GithubWorkspacePanel({
    open,
    context,
    auth,
    openAuth,
    onConnectGithub,
    onOpenCodeTab,
    onBranchChange,
    initialSubTab,
    autoPanel,
    onToggleAutoPanel,
    onSummaryChange,
    currentHtml
  }) {
    const [subTab, setSubTab] = useState(initialSubTab || "branches");
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState(null);

    const [repo, setRepo] = useState(context?.repo || "");
    const [source, setSource] = useState("github");
    const [setupState, setSetupState] = useState("");
    const [defaultBranch, setDefaultBranch] = useState("main");
    const [activeBranch, setActiveBranch] = useState(context?.branch || "main");
    const [branches, setBranches] = useState([]);
    const [commits, setCommits] = useState([]);

    const [pulls, setPulls] = useState([]);
    const [prFilter, setPrFilter] = useState("open");
    const [prCreateOpen, setPrCreateOpen] = useState(false);
    const [prForm, setPrForm] = useState({ head: "", base: "main", title: "", body: "", draft: false });
    const [selectedPr, setSelectedPr] = useState(null);
    const [prDetailBusy, setPrDetailBusy] = useState(false);
    const [mergeMethod, setMergeMethod] = useState("merge");
    const [mergeDeleteBranch, setMergeDeleteBranch] = useState(true);
    const [showFiles, setShowFiles] = useState(false);

    const [actionsData, setActionsData] = useState({ runs: [], workflows: [], enabled: false });
    const [actionsBranchFilter, setActionsBranchFilter] = useState("");
    const [expandedRunId, setExpandedRunId] = useState(null);
    const [runJobs, setRunJobs] = useState({});
    const [dispatchWfId, setDispatchWfId] = useState("");
    const [dispatchRef, setDispatchRef] = useState("main");

    const [newBranchOpen, setNewBranchOpen] = useState(false);
    const [newBranchName, setNewBranchName] = useState("");
    const [newBranchBase, setNewBranchBase] = useState("main");
    const [commitMsg, setCommitMsg] = useState("");

    const [myRepos, setMyRepos] = useState([]);
    const [selectedLinkRepo, setSelectedLinkRepo] = useState("");
    const [createRepoName, setCreateRepoName] = useState("");
    const [createRepoPrivate, setCreateRepoPrivate] = useState(true);
    const [confirmDelBranch, setConfirmDelBranch] = useState("");

    const appId = context?.appId || null;
    const contextRepo = context?.repo || "";
    const effectiveRepo = repo || contextRepo || "";

    useEffect(() => {
      if (initialSubTab && ["branches", "pulls", "actions", "files"].includes(initialSubTab)) {
        setSubTab(initialSubTab);
      }
    }, [initialSubTab]);

    useEffect(() => {
      if (contextRepo && contextRepo !== repo) setRepo(contextRepo);
      if (context?.branch) setActiveBranch(context.branch);
    }, [contextRepo, context?.branch, appId]);

    const tabRefs = useRef([]);
    const TABS = [
      { id: "branches", label: "Dallar", count: branches.length },
      { id: "pulls", label: "Pull Requests", count: pulls.filter((p) => p.state === "open").length },
      { id: "actions", label: "Actions", count: actionsData.runs.length },
      { id: "files", label: "Dosyalar", count: commits.length }
    ];

    function onTabKeyDown(e, idx) {
      let next = -1;
      if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = TABS.length - 1;
      if (next >= 0) {
        e.preventDefault();
        setSubTab(TABS[next].id);
        tabRefs.current[next]?.focus();
      }
    }

    async function loadAll(forceFresh = false) {
      if (!auth?.user || !api) return;
      if (!appId && !effectiveRepo) {
        setSetupState(auth.user.github ? "repository" : "account");
        if (auth.user.github) {
          api("GET", "/api/me/github/repos").then((r) => setMyRepos(Array.isArray(r?.repos) ? r.repos : [])).catch(() => {});
        }
        return;
      }
      setBusy("load");
      setNotice(null);
      try {
        if (appId) {
          const gitInfo = await api("GET", `/api/apps/${encodeURIComponent(appId)}/git?source=github`).catch(() => null);
          if (gitInfo && !gitInfo.setup && gitInfo.repo) {
            setSource("github");
            setSetupState("");
            setRepo(gitInfo.repo);
            const [insRes, prRes, actRes] = await Promise.all([
              api("GET", `/api/apps/${encodeURIComponent(appId)}/git/insights?source=github${forceFresh ? "&fresh=1" : ""}`).catch(() => null),
              api("GET", `/api/apps/${encodeURIComponent(appId)}/git/pulls?source=github&repo=${encodeURIComponent(gitInfo.repo)}&state=${encodeURIComponent(prFilter)}`).catch(() => null),
              api("GET", `/api/apps/${encodeURIComponent(appId)}/git/actions?repo=${encodeURIComponent(gitInfo.repo)}${actionsBranchFilter ? "&branch=" + encodeURIComponent(actionsBranchFilter) : ""}`).catch(() => null)
            ]);
            const brList = Array.isArray(insRes?.branches) && insRes.branches.length
              ? insRes.branches
              : (gitInfo.branches || []).map((name) => ({ name, isDefault: name === gitInfo.defaultBranch, ahead: 0, behind: 0 }));
            setDefaultBranch(insRes?.defaultBranch || gitInfo.defaultBranch || "main");
            setNewBranchBase(insRes?.defaultBranch || gitInfo.defaultBranch || "main");
            setDispatchRef(insRes?.defaultBranch || gitInfo.defaultBranch || "main");
            setBranches(brList);
            setCommits(insRes?.branches?.find((b) => b.name === activeBranch)?.commits || insRes?.branches?.[0]?.commits || []);
            const prList = Array.isArray(prRes?.pulls) ? prRes.pulls : [];
            setPulls(prList);
            const act = actRes || { runs: insRes?.pipeline?.runs || [], workflows: [], enabled: !!insRes?.pipeline?.actions };
            setActionsData({ runs: act.runs || [], workflows: act.workflows || [], enabled: !!act.enabled });
            if (act.workflows?.length && !dispatchWfId) setDispatchWfId(String(act.workflows[0].id));
            publishSummary(prList, act.runs || []);
            return;
          }
          // GitHub bağlantısı veya bağlı depo yoksa yerel Gitmapp dallarını da yükle
          setSetupState(gitInfo?.setup || (auth.user.github ? "repository" : "account"));
          setSource("gitmapp");
          if (auth.user.github) {
            api("GET", "/api/me/github/repos").then((r) => setMyRepos(Array.isArray(r?.repos) ? r.repos : [])).catch(() => {});
          }
          const [localIns, localPr] = await Promise.all([
            api("GET", `/api/apps/${encodeURIComponent(appId)}/git/insights?source=gitmapp`).catch(() => null),
            api("GET", `/api/apps/${encodeURIComponent(appId)}/git/pulls?source=gitmapp&state=${encodeURIComponent(prFilter)}`).catch(() => null)
          ]);
          const localBr = Array.isArray(localIns?.branches) ? localIns.branches : [{ name: "main", isDefault: true, ahead: 0, behind: 0 }];
          setDefaultBranch("main");
          setBranches(localBr);
          setCommits(localBr[0]?.commits || []);
          const lp = Array.isArray(localPr?.pulls) ? localPr.pulls : [];
          setPulls(lp);
          setActionsData({ runs: [], workflows: [], enabled: false });
          publishSummary(lp, []);
          return;
        }

        // Yalnız seçili GitHub deposu modu (appId yok)
        if (!auth.user.github) {
          setSetupState("account");
          return;
        }
        setSetupState("");
        setSource("github");
        const qRepo = encodeURIComponent(effectiveRepo);
        const [brRes, prRes, actRes] = await Promise.all([
          api("GET", `/api/me/github/branches?repo=${qRepo}`).catch(() => null),
          api("GET", `/api/me/github/pulls?repo=${qRepo}&state=${encodeURIComponent(prFilter)}`).catch(() => null),
          api("GET", `/api/me/github/actions?repo=${qRepo}${actionsBranchFilter ? "&branch=" + encodeURIComponent(actionsBranchFilter) : ""}`).catch(() => null)
        ]);
        const defBr = brRes?.defaultBranch || "main";
        setDefaultBranch(defBr);
        setNewBranchBase(defBr);
        setDispatchRef(defBr);
        setBranches(Array.isArray(brRes?.branches) ? brRes.branches : []);
        const prList = Array.isArray(prRes?.pulls) ? prRes.pulls : [];
        setPulls(prList);
        const act = actRes || { runs: [], workflows: [], enabled: false };
        setActionsData({ runs: act.runs || [], workflows: act.workflows || [], enabled: !!act.enabled });
        if (act.workflows?.length && !dispatchWfId) setDispatchWfId(String(act.workflows[0].id));
        publishSummary(prList, act.runs || []);
      } catch (e) {
        setNotice({ err: true, text: e?.message || "GitHub verileri alınamadı." });
      } finally {
        setBusy("");
      }
    }

    function publishSummary(prList, runList) {
      const openPrs = prList.filter((p) => p.state === "open").length;
      const runningActions = runList.filter((r) => r.status !== "completed").length;
      const failedActions = runList.filter((r) => r.status === "completed" && ["failure", "timed_out"].includes(r.conclusion)).length;
      onSummaryChange?.({ openPrs, runningActions, failedActions, hasActions: runList.length > 0 });
    }

    useEffect(() => {
      if (open && auth?.user) loadAll(false);
    }, [open, auth?.user?.id, auth?.user?.github, appId, effectiveRepo, prFilter, actionsBranchFilter]);

    // Actions çalışırken 12 sn aralıkla canlı takip
    useEffect(() => {
      const hasRunning = actionsData.runs.some((r) => r.status !== "completed");
      if (!open || subTab !== "actions" || !hasRunning || source !== "github") return;
      const timer = setInterval(() => loadAll(true), 12000);
      return () => clearInterval(timer);
    }, [open, subTab, actionsData.runs, source]);

    async function linkRepo(e) {
      e.preventDefault();
      if (!appId || !selectedLinkRepo || busy) return;
      setBusy("link");
      setNotice(null);
      try {
        const res = await api("POST", `/api/apps/${encodeURIComponent(appId)}/git/link`, { repo: selectedLinkRepo });
        setRepo(res.repo);
        setSetupState("");
        toast?.("Depo bağlandı: " + res.repo);
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function createRepo(e) {
      e.preventDefault();
      if (!appId || busy) return;
      setBusy("mkrepo");
      setNotice(null);
      try {
        const res = await api("POST", `/api/apps/${encodeURIComponent(appId)}/git/repository`, {
          ...(createRepoName.trim() ? { name: createRepoName.trim() } : {}),
          private: createRepoPrivate,
          ...(currentHtml ? { initialHtml: currentHtml } : {})
        });
        setRepo(res.repo);
        setSetupState("");
        toast?.("GitHub deposu oluşturuldu: " + res.repo);
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handleCreateBranch(e) {
      e.preventDefault();
      const name = newBranchName.trim();
      if (!name || busy) return;
      setBusy("mkbr");
      setNotice(null);
      try {
        if (appId) {
          const brData = await api("GET", `/api/apps/${encodeURIComponent(appId)}/git/branch?source=${source}&name=${encodeURIComponent(newBranchBase)}${source === "github" ? "&repo=" + encodeURIComponent(effectiveRepo) : ""}`);
          await api("POST", `/api/apps/${encodeURIComponent(appId)}/git/branches?source=${source}`, {
            name, base: newBranchBase, head: brData.head, ...(source === "github" ? { repo: effectiveRepo } : {})
          });
        } else {
          await api("POST", "/api/me/github/branches", { repo: effectiveRepo, name, base: newBranchBase });
        }
        setNewBranchName("");
        setNewBranchOpen(false);
        setActiveBranch(name);
        onBranchChange?.({ repo: effectiveRepo, branch: name });
        toast?.("Yeni dal açıldı: " + name);
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handleDeleteBranch(name) {
      if (!name || busy) return;
      setBusy("delbr:" + name);
      setNotice(null);
      try {
        if (appId) {
          await api("DELETE", `/api/apps/${encodeURIComponent(appId)}/git/branches?source=${source}&name=${encodeURIComponent(name)}${source === "github" ? "&repo=" + encodeURIComponent(effectiveRepo) : ""}`);
        } else {
          await api("DELETE", `/api/me/github/branches?repo=${encodeURIComponent(effectiveRepo)}&name=${encodeURIComponent(name)}`);
        }
        setConfirmDelBranch("");
        if (activeBranch === name) setActiveBranch(defaultBranch);
        toast?.("Dal silindi: " + name);
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handleCommit(e) {
      e.preventDefault();
      if (!appId || !currentHtml || !commitMsg.trim() || busy) return;
      setBusy("commit");
      setNotice(null);
      try {
        const brData = await api("GET", `/api/apps/${encodeURIComponent(appId)}/git/branch?source=${source}&name=${encodeURIComponent(activeBranch)}${source === "github" ? "&repo=" + encodeURIComponent(effectiveRepo) : ""}`);
        await api("POST", `/api/apps/${encodeURIComponent(appId)}/git/commits?source=${source}`, {
          name: activeBranch,
          head: brData.head,
          message: commitMsg.trim(),
          html: currentHtml,
          ...(source === "github" ? { repo: effectiveRepo } : {})
        });
        setCommitMsg("");
        toast?.("Değişiklik dala kaydedildi (" + activeBranch + ")");
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function openPrDetail(pr) {
      setSelectedPr({ pull: pr, files: [], checks: { total: 0, passed: 0, failed: 0, running: 0, items: [] } });
      setShowFiles(false);
      setPrDetailBusy(true);
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/pulls/${pr.number}?source=${source}${source === "github" ? "&repo=" + encodeURIComponent(effectiveRepo) : ""}`
          : `/api/me/github/pulls/${pr.number}?repo=${encodeURIComponent(effectiveRepo)}`;
        const detail = await api("GET", endpoint);
        if (detail?.pull) setSelectedPr(detail);
      } catch (err) {
        toast?.(err.message);
      } finally {
        setPrDetailBusy(false);
      }
    }

    async function handleCreatePr(e) {
      e.preventDefault();
      if (!prForm.head || !prForm.base || busy) return;
      setBusy("mkpr");
      setNotice(null);
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/pulls?source=${source}`
          : "/api/me/github/pulls";
        const res = await api("POST", endpoint, {
          ...(effectiveRepo ? { repo: effectiveRepo } : {}),
          head: prForm.head,
          base: prForm.base,
          title: prForm.title.trim() || `${prForm.head} → ${prForm.base}`,
          body: prForm.body.trim(),
          draft: !!prForm.draft
        });
        setPrCreateOpen(false);
        setPrForm({ head: "", base: defaultBranch, title: "", body: "", draft: false });
        toast?.(res.updated ? `PR #${res.number} güncellendi` : `PR #${res.number} açıldı`);
        window.dispatchEvent(new CustomEvent("gm:github-activity", { detail: { kind: "pr", number: res.number } }));
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handleMergePr(pr) {
      if (!pr || busy) return;
      setBusy("merge");
      setNotice(null);
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/pulls/${pr.number}/merge?source=${source}`
          : `/api/me/github/pulls/${pr.number}/merge`;
        await api("POST", endpoint, {
          ...(effectiveRepo ? { repo: effectiveRepo } : {}),
          merge_method: mergeMethod,
          deleteBranch: mergeDeleteBranch,
          head: pr.head
        });
        toast?.(`PR #${pr.number} birleştirildi (${mergeMethod})`);
        setSelectedPr(null);
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handlePrState(pr, state) {
      if (!pr || busy) return;
      setBusy("prstate");
      setNotice(null);
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/pulls/${pr.number}/state?source=${source}`
          : `/api/me/github/pulls/${pr.number}/state`;
        await api("POST", endpoint, {
          ...(effectiveRepo ? { repo: effectiveRepo } : {}),
          state
        });
        toast?.(state === "closed" ? `PR #${pr.number} kapatıldı` : `PR #${pr.number} yeniden açıldı`);
        await openPrDetail({ ...pr, state });
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function toggleRunJobs(runId) {
      if (expandedRunId === runId) { setExpandedRunId(null); return; }
      setExpandedRunId(runId);
      if (runJobs[runId]) return;
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/actions/${runId}/jobs?repo=${encodeURIComponent(effectiveRepo)}`
          : `/api/me/github/actions/${runId}/jobs?repo=${encodeURIComponent(effectiveRepo)}`;
        const res = await api("GET", endpoint);
        setRunJobs((prev) => ({ ...prev, [runId]: res.jobs || [] }));
      } catch (err) {
        toast?.(err.message);
      }
    }

    async function handleRunAction(runId, kind, failedOnly = false) {
      if (busy) return;
      setBusy(`act:${runId}:${kind}`);
      try {
        const baseEp = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/actions/${runId}`
          : `/api/me/github/actions/${runId}`;
        await api("POST", `${baseEp}/${kind}`, { repo: effectiveRepo, ...(failedOnly ? { failedOnly: true } : {}) });
        toast?.(kind === "cancel" ? "İş akışı durduruluyor" : "İş akışı yeniden başlatıldı");
        await loadAll(true);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    async function handleDispatchWorkflow(e) {
      e.preventDefault();
      if (!dispatchWfId || busy) return;
      setBusy("dispatch");
      try {
        const endpoint = appId
          ? `/api/apps/${encodeURIComponent(appId)}/git/workflows/${encodeURIComponent(dispatchWfId)}/dispatch`
          : `/api/me/github/workflows/${encodeURIComponent(dispatchWfId)}/dispatch`;
        await api("POST", endpoint, { repo: effectiveRepo, ref: dispatchRef || defaultBranch });
        toast?.("GitHub Actions iş akışı tetiklendi");
        setTimeout(() => loadAll(true), 1200);
      } catch (err) {
        setNotice({ err: true, text: err.message });
      } finally {
        setBusy("");
      }
    }

    const activeBranchObj = useMemo(() => branches.find((b) => b.name === activeBranch) || branches[0], [branches, activeBranch]);

    if (!auth?.user) {
      return html`
        <div class="gm-gh-wrap">
          <div class="gm-gh-body">
            <div class="gm-gh-card" style=${{ padding: "16px" }}>
              <div style=${{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <${Icon} n="github" s=${18}/>
                <b>GitHub Çalışma Alanı</b>
              </div>
              <p class="gm-gh-meta" style=${{ margin: "0 0 12px" }}>Dallarını, Pull Request’lerini ve GitHub Actions akışlarını doğrudan çalışma alanının yanından yönetmek için giriş yap.</p>
              <button type="button" class="gm-gh-btn accent" onClick=${() => openAuth?.("GitHub paneli için giriş yap.")}>Giriş yap</button>
            </div>
          </div>
        </div>
      `;
    }

    return html`
      <div class="gm-gh-wrap">
        <header class="gm-gh-head">
          <div class="gm-gh-repo-row">
            <${Icon} n="github" s=${16}/>
            ${effectiveRepo ? html`
              <a class="gm-gh-repo-link" href=${"https://github.com/" + effectiveRepo} target="_blank" rel="noopener noreferrer">
                ${effectiveRepo} <${Icon} n="external" s=${12}/>
              </a>
            ` : html`<strong style=${{ fontSize: "13px" }}>${context?.title || "Gitmapp Sürüm Kontrolü"}</strong>`}
            <span class="gm-gh-pill">${source === "github" ? "GitHub" : "Gitmapp Yerel"}</span>
            <span style=${{ flex: 1 }}></span>
            <button
              type="button"
              class="gm-gh-btn sm"
              aria-pressed=${!!autoPanel}
              title="Sağ kenardaki ikona gelince otomatik aç, çıkınca otomatik kapat"
              onClick=${onToggleAutoPanel}
            >
              <${Icon} n="sparkles" s=${12}/> ${autoPanel ? "Otomatik: Açık" : "Otomatik"}
            </button>
            <button
              type="button"
              class="gm-gh-btn sm"
              aria-label="GitHub panelini yenile"
              disabled=${busy === "load"}
              onClick=${() => loadAll(true)}
            >
              <${Icon} n="refresh" s=${13}/>
            </button>
          </div>

          <div class="gm-gh-controls-row">
            <select class="gm-gh-branch-sel" aria-label="Aktif dal seç" value=${activeBranch} onChange=${(e) => {
              const next = e.target.value;
              setActiveBranch(next);
              onBranchChange?.({ repo: effectiveRepo, branch: next });
            }}>
              ${branches.length ? branches.map((b) => html`<option key=${b.name} value=${b.name}>${b.name}${b.isDefault ? " (varsayılan)" : ""}</option>`) : html`<option value=${activeBranch}>${activeBranch}</option>`}
            </select>
            ${activeBranchObj && !activeBranchObj.isDefault && (activeBranchObj.ahead > 0 || activeBranchObj.behind > 0) && html`
              <span class="gm-gh-pill" title="Ana dala göre önde / geride">↑${activeBranchObj.ahead || 0} ↓${activeBranchObj.behind || 0}</span>
            `}
            <button type="button" class="gm-gh-btn sm" onClick=${() => setNewBranchOpen((v) => !v)}>+ Yeni dal</button>
          </div>

          ${newBranchOpen && html`
            <form class="gm-gh-grid-2" onSubmit=${handleCreateBranch}>
              <input type="text" class="gm-gh-in" aria-label="Yeni dal adı" placeholder="feat/yeni-ozellik" value=${newBranchName} onInput=${(e) => setNewBranchName(e.target.value)}/>
              <div style=${{ display: "flex", gap: "6px" }}>
                <select class="gm-gh-branch-sel" aria-label="Kaynak dal" value=${newBranchBase} onChange=${(e) => setNewBranchBase(e.target.value)}>
                  ${branches.map((b) => html`<option key=${b.name} value=${b.name}>${b.name}</option>`)}
                </select>
                <button type="submit" class="gm-gh-btn accent sm" disabled=${!newBranchName.trim() || busy === "mkbr"}>Oluştur</button>
              </div>
            </form>
          `}
        </header>

        ${notice && html`
          <div role=${notice.err ? "alert" : "status"} style=${{ padding: "8px 12px", fontSize: "12px", borderBottom: "1px solid var(--spectrum-line)", color: notice.err ? "#f85149" : "#3fb950" }}>
            ${notice.text}
          </div>
        `}

        <div class="gm-gh-tablist" role="tablist" aria-label="GitHub bölümleri">
          ${TABS.map((t, idx) => html`
            <button
              key=${t.id}
              ref=${(el) => { tabRefs.current[idx] = el; }}
              type="button"
              role="tab"
              class="gm-gh-tab"
              aria-selected=${subTab === t.id}
              tabIndex=${subTab === t.id ? 0 : -1}
              onKeyDown=${(e) => onTabKeyDown(e, idx)}
              onClick=${() => setSubTab(t.id)}
            >
              <span>${t.label}</span>
              ${t.count > 0 && html`<span class="gm-gh-tab-count">${t.count}</span>`}
            </button>
          `)}
        </div>

        <div class="gm-gh-body">
          ${setupState === "account" && html`
            <div class="gm-gh-card" style=${{ padding: "12px" }}>
              <b>GitHub Hesabını Bağla</b>
              <p class="gm-gh-meta" style=${{ margin: "6px 0 10px" }}>Projelerin doğrudan kendi GitHub deponda dallar, PR’lar ve GitHub Actions ile tam uyumlu çalışsın.</p>
              <button type="button" class="gm-gh-btn accent" onClick=${onConnectGithub}><${Icon} n="github" s=${14}/> GitHub’ı Bağla</button>
            </div>
          `}

          ${setupState === "repository" && appId && html`
            <div class="gm-gh-card" style=${{ padding: "12px" }}>
              <b>Bu Projeyi Bir GitHub Deposuna Bağla</b>
              <p class="gm-gh-meta" style=${{ margin: "4px 0 10px" }}>Yeni bir depo oluşturup mevcut kodu hemen gönderebilir veya var olan bir deponu seçebilirsin.</p>
              <form class="gm-gh-form" style=${{ padding: 0, marginBottom: "10px" }} onSubmit=${createRepo}>
                <div class="gm-gh-grid-2">
                  <input type="text" class="gm-gh-in" aria-label="Yeni depo adı" placeholder="Depo adı (boşsa otomatik)" value=${createRepoName} onInput=${(e) => setCreateRepoName(e.target.value)}/>
                  <select class="gm-gh-branch-sel" aria-label="Depo gizliliği" value=${createRepoPrivate ? "private" : "public"} onChange=${(e) => setCreateRepoPrivate(e.target.value === "private")}>
                    <option value="private">Özel (Private)</option>
                    <option value="public">Herkese açık (Public)</option>
                  </select>
                </div>
                <button type="submit" class="gm-gh-btn primary" disabled=${busy === "mkrepo"}>${busy === "mkrepo" ? "Oluşturuluyor…" : "Yeni Depo Oluştur ve Kodu Gönder"}</button>
              </form>
              ${myRepos.length > 0 && html`
                <form style=${{ display: "flex", gap: "6px", borderTop: "1px solid var(--spectrum-line)", paddingTop: "10px" }} onSubmit=${linkRepo}>
                  <select class="gm-gh-branch-sel" aria-label="Mevcut GitHub deposu" value=${selectedLinkRepo} onChange=${(e) => setSelectedLinkRepo(e.target.value)}>
                    <option value="">Mevcut deponu seç…</option>
                    ${myRepos.map((r) => html`<option key=${r.full_name} value=${r.full_name}>${r.full_name}</option>`)}
                  </select>
                  <button type="submit" class="gm-gh-btn" disabled=${!selectedLinkRepo || busy === "link"}>Bağla</button>
                </form>
              `}
            </div>
          `}

          ${subTab === "branches" && html`
            ${appId && currentHtml && html`
              <div class="gm-gh-card">
                <div class="gm-gh-card-head">
                  <span>Hızlı Commit & Push (${activeBranch})</span>
                  <span class="gm-gh-pill">${source === "github" ? "GitHub" : "Yerel"}</span>
                </div>
                <form class="gm-gh-form" onSubmit=${handleCommit}>
                  <input type="text" class="gm-gh-in" aria-label="Commit mesajı" placeholder="ör. Sağ panel GitHub görünümü güncellendi" value=${commitMsg} onInput=${(e) => setCommitMsg(e.target.value)}/>
                  <button type="submit" class="gm-gh-btn primary" disabled=${!commitMsg.trim() || busy === "commit"}>${busy === "commit" ? "Kaydediliyor…" : "Değişikliği Kaydet (Commit)"}</button>
                </form>
              </div>
            `}

            <div class="gm-gh-card">
              <div class="gm-gh-card-head">
                <span>Dallar (${branches.length})</span>
                <span class="gm-gh-meta">Varsayılan: <code>${defaultBranch}</code></span>
              </div>
              <div class="gm-gh-list">
                ${branches.length === 0 ? html`<div class="gm-gh-row"><span class="gm-gh-meta">Henüz listelenecek dal yok.</span></div>`
                : branches.map((b) => {
                  const ahead = Number(b.ahead || 0);
                  const behind = Number(b.behind || 0);
                  const totalAB = Math.max(1, ahead + behind);
                  return html`
                    <div key=${b.name} class="gm-gh-row">
                      <div class="gm-gh-row-top">
                        <span class="gm-gh-mono">${b.name}</span>
                        ${b.isDefault && html`<span class="gm-gh-pill ok">varsayılan</span>`}
                        ${b.name === activeBranch && html`<span class="gm-gh-pill">aktif</span>`}
                        ${b.pr && html`<button type="button" class=${"gm-gh-pill " + (b.pr.state === "merged" ? "merged" : b.pr.state === "open" ? "ok" : "")} style=${{ cursor: "pointer" }} onClick=${() => { setSubTab("pulls"); openPrDetail(b.pr); }}>PR #${b.pr.number}</button>`}
                        <span style=${{ flex: 1 }}></span>
                        ${!b.isDefault && (ahead > 0 || behind > 0) && html`
                          <div style=${{ display: "flex", alignItems: "center", gap: "6px" }} title=${`${behind} geride · ${ahead} önde`}>
                            <span class="gm-gh-meta">${behind}</span>
                            <div class="gm-gh-ab-bar">
                              <div class="gm-gh-ab-behind" style=${{ width: Math.round((behind / totalAB) * 100) + "%" }}></div>
                              <div class="gm-gh-ab-mid"></div>
                              <div class="gm-gh-ab-ahead" style=${{ width: Math.round((ahead / totalAB) * 100) + "%" }}></div>
                            </div>
                            <span class="gm-gh-meta">${ahead}</span>
                          </div>
                        `}
                      </div>
                      ${b.last?.message && html`<div class="gm-gh-meta">${b.last.message} · ${relTime(b.last.date)}</div>`}
                      <div class="gm-gh-controls-row">
                        ${b.name !== activeBranch && html`
                          <button type="button" class="gm-gh-btn sm" onClick=${() => { setActiveBranch(b.name); onBranchChange?.({ repo: effectiveRepo, branch: b.name }); }}>Geç</button>
                        `}
                        ${!b.isDefault && html`
                          <button type="button" class="gm-gh-btn sm" onClick=${() => { setPrForm({ head: b.name, base: defaultBranch, title: b.last?.message || b.name, body: "", draft: false }); setPrCreateOpen(true); setSubTab("pulls"); }}>PR Aç</button>
                          ${confirmDelBranch === b.name ? html`
                            <button type="button" class="gm-gh-btn sm danger" disabled=${busy === "delbr:" + b.name} onClick=${() => handleDeleteBranch(b.name)}>Silmeyi Onayla</button>
                            <button type="button" class="gm-gh-btn sm" onClick=${() => setConfirmDelBranch("")}>Vazgeç</button>
                          ` : html`
                            <button type="button" class="gm-gh-btn sm danger" aria-label=${b.name + " dalını sil"} onClick=${() => setConfirmDelBranch(b.name)}><${Icon} n="trash" s=${12}/></button>
                          `}
                        `}
                      </div>
                    </div>
                  `;
                })}
              </div>
            </div>
          `}

          ${subTab === "pulls" && (selectedPr ? html`
            <div class="gm-gh-card">
              <div class="gm-gh-card-head">
                <button type="button" class="gm-gh-btn sm" onClick=${() => setSelectedPr(null)}>← Tüm PR’lar</button>
                <span class=${"gm-gh-pill " + (selectedPr.pull.merged ? "merged" : selectedPr.pull.state === "open" ? "ok" : "err")}>
                  ${selectedPr.pull.merged ? "Birleştirildi" : selectedPr.pull.state === "open" ? "Açık" : "Kapalı"}
                </span>
              </div>
              <div style=${{ padding: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div>
                  <h3 style=${{ margin: "0 0 6px", fontSize: "14px", lineHeight: 1.35 }}>
                    <span style=${{ color: "var(--spectrum-muted)" }}>#${selectedPr.pull.number} </span>
                    ${selectedPr.pull.title}
                  </h3>
                  <div class="gm-gh-meta">
                    ${selectedPr.pull.author ? html`<b>@${selectedPr.pull.author}</b> · ` : ""}
                    <code class="gm-gh-mono">${selectedPr.pull.base}</code> ← <code class="gm-gh-mono">${selectedPr.pull.head}</code>
                    ${selectedPr.pull.changedFiles ? html` · <span>${selectedPr.pull.changedFiles} dosya (+${selectedPr.pull.additions || 0} / -${selectedPr.pull.deletions || 0})</span>` : ""}
                  </div>
                </div>

                ${selectedPr.pull.body && html`
                  <div style=${{ padding: "8px 10px", borderRadius: "8px", border: "1px solid var(--spectrum-line)", fontSize: "12px", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                    ${selectedPr.pull.body}
                  </div>
                `}

                <div class="gm-gh-card">
                  <div class="gm-gh-card-head">
                    <span>Kontroller & Checks</span>
                    <span class="gm-gh-meta">${prDetailBusy ? "Denetleniyor…" : selectedPr.checks.total ? `${selectedPr.checks.passed}/${selectedPr.checks.total} geçti` : "Ek check kaydı yok"}</span>
                  </div>
                  ${selectedPr.checks.items.map((c) => {
                    const sm = statusMeta(c.status, c.conclusion);
                    return html`
                      <div key=${c.id} class="gm-gh-check-row">
                        <span class=${"gm-gh-pill " + sm.tone}>${sm.label}</span>
                        <span style=${{ flex: 1 }}>${c.name}</span>
                        ${c.url && html`<a href=${c.url} target="_blank" rel="noopener noreferrer" class="gm-gh-meta">Ayrıntı</a>`}
                      </div>
                    `;
                  })}
                </div>

                ${selectedPr.files?.length > 0 && html`
                  <div class="gm-gh-card">
                    <div class="gm-gh-card-head">
                      <span>Değişen Dosyalar (${selectedPr.files.length})</span>
                      <button type="button" class="gm-gh-btn sm" onClick=${() => setShowFiles((v) => !v)}>${showFiles ? "Gizle" : "Göster"}</button>
                    </div>
                    ${showFiles && selectedPr.files.map((f) => html`
                      <div key=${f.filename} class="gm-gh-row">
                        <div class="gm-gh-row-top">
                          <code class="gm-gh-mono" style=${{ flex: 1 }}>${f.filename}</code>
                          <span class="gm-gh-pill ok">+${f.additions}</span>
                          <span class="gm-gh-pill err">-${f.deletions}</span>
                        </div>
                        ${f.patch && html`<pre class="gm-gh-patch">${f.patch}</pre>`}
                      </div>
                    `)}
                  </div>
                `}

                ${selectedPr.pull.state === "open" && !selectedPr.pull.merged && html`
                  <div class="gm-gh-card" style=${{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <b style=${{ fontSize: "12.5px" }}>Birleştirme Seçenekleri</b>
                    <div class="gm-gh-grid-2">
                      <select class="gm-gh-branch-sel" aria-label="Birleştirme yöntemi" value=${mergeMethod} onChange=${(e) => setMergeMethod(e.target.value)}>
                        <option value="merge">Create a merge commit</option>
                        <option value="squash">Squash and merge</option>
                        <option value="rebase">Rebase and merge</option>
                      </select>
                      <button type="button" class="gm-gh-btn primary" disabled=${busy === "merge"} onClick=${() => handleMergePr(selectedPr.pull)}>
                        ${busy === "merge" ? "Birleştiriliyor…" : "Pull Request’i Birleştir"}
                      </button>
                    </div>
                    <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                      <label style=${{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }}><input type="checkbox" checked=${mergeDeleteBranch} onChange=${(e) => setMergeDeleteBranch(e.target.checked)}/> Birleştirdikten sonra dalı sil</label>
                      <button type="button" class="gm-gh-btn sm danger" disabled=${busy === "prstate"} onClick=${() => handlePrState(selectedPr.pull, "closed")}>PR’ı Kapat</button>
                    </div>
                  </div>
                `}

                ${selectedPr.pull.state === "closed" && !selectedPr.pull.merged && html`
                  <button type="button" class="gm-gh-btn" disabled=${busy === "prstate"} onClick=${() => handlePrState(selectedPr.pull, "open")}>PR’ı Yeniden Aç</button>
                `}

                ${selectedPr.pull.url && html`
                  <a href=${selectedPr.pull.url} target="_blank" rel="noopener noreferrer" class="gm-gh-btn">GitHub’da Görüntüle <${Icon} n="external" s=${13}/></a>
                `}
              </div>
            </div>
          ` : html`
            <div class="gm-gh-controls-row">
              ${[["open", "Açık"], ["closed", "Kapalı"], ["all", "Tümü"]].map(([k, lbl]) => html`
                <button key=${k} type="button" class="gm-gh-btn sm" aria-pressed=${prFilter === k} onClick=${() => setPrFilter(k)}>${lbl}</button>
              `)}
              <span style=${{ flex: 1 }}></span>
              <button type="button" class="gm-gh-btn primary sm" onClick=${() => {
                setPrForm((prev) => ({
                  ...prev,
                  head: prev.head || (activeBranch !== defaultBranch ? activeBranch : (branches.find((b) => !b.isDefault)?.name || "")),
                  base: prev.base || defaultBranch
                }));
                setPrCreateOpen((v) => !v);
              }}>+ Yeni PR</button>
            </div>

            ${prCreateOpen && html`
              <div class="gm-gh-card">
                <form class="gm-gh-form" onSubmit=${handleCreatePr}>
                  <div class="gm-gh-grid-2">
                    <select class="gm-gh-branch-sel" aria-label="Kaynak dal (compare)" value=${prForm.head} onChange=${(e) => setPrForm({ ...prForm, head: e.target.value })}>
                      <option value="">Kaynak dal seç…</option>
                      ${branches.filter((b) => b.name !== prForm.base).map((b) => html`<option key=${b.name} value=${b.name}>${b.name}</option>`)}
                    </select>
                    <select class="gm-gh-branch-sel" aria-label="Hedef dal (base)" value=${prForm.base} onChange=${(e) => setPrForm({ ...prForm, base: e.target.value })}>
                      ${branches.map((b) => html`<option key=${b.name} value=${b.name}>→ ${b.name}</option>`)}
                    </select>
                  </div>
                  <input type="text" class="gm-gh-in" aria-label="Pull Request başlığı" placeholder="PR başlığı" value=${prForm.title} onInput=${(e) => setPrForm({ ...prForm, title: e.target.value })}/>
                  <textarea class="gm-gh-ta" aria-label="Pull Request açıklaması" placeholder="Yapılan değişiklikleri özetle…" value=${prForm.body} onInput=${(e) => setPrForm({ ...prForm, body: e.target.value })}></textarea>
                  <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                    <label style=${{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px" }}><input type="checkbox" checked=${prForm.draft} onChange=${(e) => setPrForm({ ...prForm, draft: e.target.checked })}/> Taslak PR (Draft)</label>
                    <div style=${{ display: "flex", gap: "6px" }}>
                      <button type="button" class="gm-gh-btn sm" onClick=${() => setPrCreateOpen(false)}>Vazgeç</button>
                      <button type="submit" class="gm-gh-btn primary sm" disabled=${!prForm.head || prForm.head === prForm.base || busy === "mkpr"}>${busy === "mkpr" ? "Açılıyor…" : "PR Oluştur"}</button>
                    </div>
                  </div>
                </form>
              </div>
            `}

            <div class="gm-gh-card">
              <div class="gm-gh-list">
                ${pulls.length === 0 ? html`<div class="gm-gh-row"><span class="gm-gh-meta">Bu filtrede Pull Request bulunamadı.</span></div>`
                : pulls.map((p) => {
                  const tone = p.merged ? "merged" : p.state === "open" ? "ok" : "err";
                  const stateLbl = p.merged ? "Birleştirildi" : p.draft ? "Taslak" : p.state === "open" ? "Açık" : "Kapalı";
                  return html`
                    <div key=${p.number} class="gm-gh-row clickable" role="button" tabIndex="0" onClick=${() => openPrDetail(p)} onKeyDown=${(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPrDetail(p); } }}>
                      <div class="gm-gh-row-top">
                        <span class=${"gm-gh-pill " + tone}>${stateLbl}</span>
                        <b style=${{ fontSize: "13px", flex: 1 }}>#${p.number} ${p.title}</b>
                      </div>
                      <div class="gm-gh-meta">
                        <code>${p.base}</code> ← <code>${p.head}</code>
                        ${p.author ? ` · @${p.author}` : ""}
                        ${p.updated ? ` · ${relTime(p.updated)}` : ""}
                        ${p.comments > 0 ? ` · ${p.comments} yorum` : ""}
                      </div>
                    </div>
                  `;
                })}
              </div>
            </div>
          `)}

          ${subTab === "actions" && html`
            ${actionsData.workflows.length > 0 && html`
              <div class="gm-gh-card">
                <div class="gm-gh-card-head">
                  <span>İş Akışı Tetikle (workflow_dispatch)</span>
                </div>
                <form class="gm-gh-form" onSubmit=${handleDispatchWorkflow}>
                  <div class="gm-gh-grid-2">
                    <select class="gm-gh-branch-sel" aria-label="GitHub iş akışı seç" value=${dispatchWfId} onChange=${(e) => setDispatchWfId(e.target.value)}>
                      ${actionsData.workflows.map((w) => html`<option key=${w.id} value=${String(w.id)}>${w.name}</option>`)}
                    </select>
                    <select class="gm-gh-branch-sel" aria-label="Çalıştırılacak dal" value=${dispatchRef} onChange=${(e) => setDispatchRef(e.target.value)}>
                      ${branches.length ? branches.map((b) => html`<option key=${b.name} value=${b.name}>${b.name}</option>`) : html`<option value="main">main</option>`}
                    </select>
                  </div>
                  <button type="submit" class="gm-gh-btn accent sm" disabled=${!dispatchWfId || busy === "dispatch"}>${busy === "dispatch" ? "Başlatılıyor…" : "İş Akışını Çalıştır"}</button>
                </form>
              </div>
            `}

            <div class="gm-gh-controls-row">
              <button type="button" class="gm-gh-btn sm" aria-pressed=${!actionsBranchFilter} onClick=${() => setActionsBranchFilter("")}>Tüm dallar</button>
              <button type="button" class="gm-gh-btn sm" aria-pressed=${actionsBranchFilter === activeBranch} onClick=${() => setActionsBranchFilter(activeBranch)}>${activeBranch}</button>
            </div>

            <div class="gm-gh-card">
              <div class="gm-gh-card-head">
                <span>GitHub Actions Çalıştırmaları</span>
                <span class="gm-gh-meta">${actionsData.runs.length} kayıt</span>
              </div>
              <div class="gm-gh-list">
                ${source !== "github" ? html`<div class="gm-gh-row"><span class="gm-gh-meta">GitHub Actions takibi için bir GitHub deposu bağla.</span></div>`
                : actionsData.runs.length === 0 ? html`<div class="gm-gh-row"><span class="gm-gh-meta">Henüz Actions çalıştırması yok.</span></div>`
                : actionsData.runs.map((r) => {
                  const sm = statusMeta(r.status, r.conclusion);
                  const isOpen = expandedRunId === r.id;
                  const jobs = runJobs[r.id] || [];
                  return html`
                    <div key=${r.id} class="gm-gh-row">
                      <div class="gm-gh-row-top" style=${{ cursor: "pointer" }} onClick=${() => toggleRunJobs(r.id)}>
                        <span class=${"gm-gh-pill " + sm.tone}>
                          <span class=${sm.spin ? "gm-gh-spin" : ""}><${Icon} n=${sm.glyph} s=${11}/></span>
                          ${sm.label}
                        </span>
                        <b style=${{ fontSize: "12.5px", flex: 1 }}>${r.displayTitle || r.name}</b>
                        <span class="gm-gh-meta">#${r.runNumber}</span>
                      </div>
                      <div class="gm-gh-meta">
                        <code>${r.branch || defaultBranch}</code> · ${r.event}${r.actor ? ` · @${r.actor}` : ""}${r.startedAt ? ` · ${relTime(r.startedAt)}` : ""}
                      </div>
                      <div class="gm-gh-controls-row">
                        <button type="button" class="gm-gh-btn sm" onClick=${() => toggleRunJobs(r.id)}>${isOpen ? "Adımları Gizle" : "Adımları Gör"}</button>
                        ${r.status !== "completed" ? html`
                          <button type="button" class="gm-gh-btn sm danger" disabled=${!!busy} onClick=${() => handleRunAction(r.id, "cancel")}>Durdur</button>
                        ` : html`
                          <button type="button" class="gm-gh-btn sm" disabled=${!!busy} onClick=${() => handleRunAction(r.id, "rerun", r.conclusion === "failure")}>
                            ${r.conclusion === "failure" ? "Hatalıları Yeniden Çalıştır" : "Yeniden Çalıştır"}
                          </button>
                        `}
                        ${r.url && html`<a href=${r.url} target="_blank" rel="noopener noreferrer" class="gm-gh-btn sm" aria-label="GitHub Actions sayfasında aç"><${Icon} n="external" s=${12}/></a>`}
                      </div>
                      ${isOpen && html`
                        <div style=${{ marginTop: "4px", borderTop: "1px solid var(--spectrum-line)", paddingTop: "6px" }}>
                          ${jobs.length === 0 ? html`<span class="gm-gh-meta">İş adımları yükleniyor…</span>` : jobs.map((j) => {
                            const jm = statusMeta(j.status, j.conclusion);
                            return html`
                              <div key=${j.id} style=${{ marginBottom: "6px" }}>
                                <div class="gm-gh-row-top">
                                  <span class=${"gm-gh-pill " + jm.tone}>${jm.label}</span>
                                  <b style=${{ fontSize: "12px" }}>${j.name}</b>
                                </div>
                                ${(j.steps || []).map((st) => {
                                  const stm = statusMeta(st.status, st.conclusion);
                                  return html`
                                    <div key=${st.number} class="gm-gh-step">
                                      <span class=${"gm-gh-pill " + stm.tone} style=${{ padding: "1px 5px", fontSize: "10px" }}>${stm.label}</span>
                                      <span>${st.number}. ${st.name}</span>
                                    </div>
                                  `;
                                })}
                              </div>
                            `;
                          })}
                        </div>
                      `}
                    </div>
                  `;
                })}
              </div>
            </div>
          `}

          ${subTab === "files" && html`
            <div class="gm-gh-card">
              <div class="gm-gh-card-head">
                <span>Depo Dosyaları & Son Commitler</span>
                <button type="button" class="gm-gh-btn accent sm" onClick=${() => onOpenCodeTab?.(effectiveRepo, activeBranch)}>Kod Gezginini Aç</button>
              </div>
              <div class="gm-gh-list">
                ${commits.length === 0 ? html`<div class="gm-gh-row"><span class="gm-gh-meta">Son commitleri görmek için bir dal veya GitHub deposu seç.</span></div>`
                : commits.map((c) => html`
                  <div key=${c.sha} class="gm-gh-row">
                    <div class="gm-gh-row-top">
                      <code class="gm-gh-mono">${String(c.sha || "").slice(0, 7)}</code>
                      <span style=${{ fontSize: "12.5px", flex: 1 }}>${c.message}</span>
                    </div>
                    <div class="gm-gh-meta">${c.author ? `@${c.author} · ` : ""}${relTime(c.date)}</div>
                  </div>
                `)}
              </div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  return { GithubWorkspacePanel, GithubEdgeTrigger };
};
