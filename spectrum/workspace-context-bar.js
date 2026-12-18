/* Gitmapp v6.77.0 — Antigravity × Codex Bağlam Geçiş Çubuğu (Başlangıç Prompt Şeridi + Üst Çalışma Penceresi) */
window.GitmappWorkspaceContextBar = function ({ React, html, Icon, api, toast }) {
  const { useState, useEffect, useRef, useMemo } = React;

  // Oturum içi hafif önbellek — açılır menü anında açılır
  const cache = { userId: null, repos: null, servers: null, branches: {} };

  function WorkspaceContextBar({
    variant = "header", // "composer" | "header"
    auth = {},
    myApps = [],
    activeRepo = "",
    activeBranch = "",
    activeProjectTitle = "",
    activeAppId = null,
    activeServerName = "",
    busy = false,
    selectedRepos = [],
    onToggleRepo = null,
    onSetActiveRepo = null,
    onSelectRepo,       // ({ full_name, default_branch, branch }) => void
    onSelectProject,    // (app) => void
    onSelectBranch,     // ({ repo, branch, isNew }) => void
    onOpenServerFiles,  // (server) => void
    onOpenRepoFiles,    // ({ repo, branch }) => void
    onOpenBranchPanel,  // () => void
    onConnectGithub,    // () => void
    onNewWork,          // () => void
    onOpenAuth          // (reason) => void
  }) {
    const selectedSet = useMemo(() => new Set(
      (Array.isArray(selectedRepos) ? selectedRepos : [])
        .map((r) => String(typeof r === "string" ? r : r?.repo || "").toLowerCase())
        .filter(Boolean)
    ), [selectedRepos]);
    const [openMenu, setOpenMenu] = useState(null); // "source" | "branch" | "project" | null
    const [sourceTab, setSourceTab] = useState("all"); // "all" | "github" | "projects" | "servers"
    const [query, setQuery] = useState("");
    const [repos, setRepos] = useState(() => (cache.userId === (auth?.user?.id || null) && cache.repos) || []);
    const [servers, setServers] = useState(() => (cache.userId === (auth?.user?.id || null) && cache.servers) || []);
    const [branches, setBranches] = useState([]);
    const [loadingSource, setLoadingSource] = useState(false);
    const [repoError, setRepoError] = useState("");
    const [loadingBranches, setLoadingBranches] = useState(false);
    const [newBranchName, setNewBranchName] = useState("");
    const rootRef = useRef(null);

    const userId = auth?.user?.id || null;
    const ghLogin = auth?.user?.github || "";

    useEffect(() => {
      if (cache.userId !== userId) {
        cache.userId = userId;
        cache.repos = null;
        cache.servers = null;
        cache.branches = {};
        setRepos([]);
        setServers([]);
        setBranches([]);
        setRepoError("");
      }
    }, [userId]);

    useEffect(() => {
      if (!openMenu) return;
      const onDown = (e) => {
        if (rootRef.current && !rootRef.current.contains(e.target)) setOpenMenu(null);
      };
      const onKey = (e) => {
        if (e.key === "Escape") setOpenMenu(null);
      };
      document.addEventListener("pointerdown", onDown);
      document.addEventListener("keydown", onKey);
      return () => {
        document.removeEventListener("pointerdown", onDown);
        document.removeEventListener("keydown", onKey);
      };
    }, [openMenu]);

    async function loadSources(force = false) {
      if (!userId || !api) return;
      if (!force && cache.userId === userId && (ghLogin ? Array.isArray(cache.repos) : true) && Array.isArray(cache.servers)) {
        if (Array.isArray(cache.repos)) setRepos(cache.repos);
        setServers(cache.servers);
        setRepoError("");
        return;
      }
      setLoadingSource(true);
      setRepoError("");
      try {
        let ghErr = "";
        const [rRes, sRes] = await Promise.all([
          ghLogin ? api("GET", "/api/me/github/repos").catch((e) => { ghErr = e?.message || "GitHub depoları alınamadı."; return null; }) : Promise.resolve({ repos: [] }),
          api("GET", "/api/me/servers").catch(() => null)
        ]);
        cache.userId = userId;
        if (ghLogin) {
          if (rRes && Array.isArray(rRes.repos)) {
            cache.repos = rRes.repos;
            setRepos(rRes.repos);
            setRepoError("");
          } else {
            cache.repos = null;
            setRepos([]);
            setRepoError(ghErr || "GitHub depoları alınamadı.");
          }
        } else {
          cache.repos = [];
          setRepos([]);
        }
        if (sRes && Array.isArray(sRes.servers)) {
          cache.servers = sRes.servers;
          setServers(sRes.servers);
        }
      } finally {
        setLoadingSource(false);
      }
    }

    async function loadBranches(repoName, force = false) {
      if (!userId || !api) return;
      if (repoName && ghLogin) {
        const key = "gh:" + repoName;
        if (!force && cache.branches[key]) {
          setBranches(cache.branches[key]);
          return;
        }
        setLoadingBranches(true);
        try {
          const res = await api("GET", "/api/me/github/branches?repo=" + encodeURIComponent(repoName)).catch(() => null);
          const list = Array.isArray(res?.branches) ? res.branches : [];
          cache.branches[key] = list;
          setBranches(list);
        } finally {
          setLoadingBranches(false);
        }
        return;
      }
      if (activeAppId) {
        const key = "app:" + activeAppId;
        if (!force && cache.branches[key]) {
          setBranches(cache.branches[key]);
          return;
        }
        setLoadingBranches(true);
        try {
          const res = await api("GET", "/api/apps/" + encodeURIComponent(activeAppId) + "/git/branches?source=gitmapp").catch(() => null);
          const list = Array.isArray(res?.branches)
            ? res.branches.map((b) => typeof b === "string" ? { name: b, isDefault: b === (res.defaultBranch || "main") } : { name: b.name, isDefault: !!b.isDefault })
            : [{ name: "main", isDefault: true }];
          cache.branches[key] = list;
          setBranches(list);
        } finally {
          setLoadingBranches(false);
        }
        return;
      }
      setBranches([{ name: activeBranch || "main", isDefault: true }]);
    }

    function toggleMenu(which) {
      if (openMenu === which) {
        setOpenMenu(null);
        return;
      }
      setQuery("");
      setNewBranchName("");
      setOpenMenu(which);
      if (which === "source") loadSources(false);
      if (which === "branch") loadBranches(activeRepo, false);
    }

    const q = query.trim().toLowerCase();
    const filteredRepos = useMemo(
      () => repos.filter((r) => !q || String(r.full_name || "").toLowerCase().includes(q)),
      [repos, q]
    );
    const filteredApps = useMemo(
      () => (Array.isArray(myApps) ? myApps : []).filter((a) => !q || String(a.title || "").toLowerCase().includes(q)),
      [myApps, q]
    );
    const filteredServers = useMemo(
      () => servers.filter((s) => !q || `${s.name || ""} ${s.host || ""} ${s.domain || ""}`.toLowerCase().includes(q)),
      [servers, q]
    );

    const sourceLabel = activeRepo
      ? "GitHub · " + activeRepo
      : activeServerName
        ? "Sunucu · " + activeServerName
        : ghLogin
          ? "GitHub · @" + ghLogin
          : "Gitmapp Bulut";
    const sourceIcon = activeRepo || ghLogin ? "github" : activeServerName ? "server" : "cloud";
    const branchLabel = activeBranch || (activeRepo ? "Varsayılan dal" : "main");
    const projectLabel = activeProjectTitle || "Yeni çalışma";

    function handleCreateBranch(e) {
      e.preventDefault();
      const name = newBranchName.trim().replace(/\s+/g, "-").replace(/[^a-zA-Z0-9._/-]/g, "");
      if (!name) return;
      setOpenMenu(null);
      setNewBranchName("");
      onSelectBranch?.({ repo: activeRepo || null, branch: name, isNew: true });
    }

    const renderSourcePopover = () => html`
      <div class="gm-wcb-pop" role="dialog" aria-label="Depo, proje ve sunucu seçimi">
        <div class="gm-wcb-pop-head">
          <div class="gm-wcb-search">
            <${Icon} n="search" s=${14}/>
            <input
              type="search"
              aria-label="Depo, proje veya sunucu ara"
              placeholder="Repo, proje veya sunucu ara…"
              value=${query}
              onInput=${(e) => setQuery(e.target.value)}
            />
          </div>
          ${userId && html`
            <button type="button" class="gm-wcb-ib" aria-label="Listeyi yenile" title="Yenile" onClick=${() => loadSources(true)}>
              <${Icon} n="refresh" s=${14}/>
            </button>
          `}
        </div>

        <div class="gm-wcb-tabs" role="tablist" aria-label="Kaynak türü">
          ${[
            ["all", "Tümü"],
            ["github", `GitHub${repos.length ? " · " + repos.length : ""}`],
            ["projects", `Projeler${myApps.length ? " · " + myApps.length : ""}`],
            ["servers", `Sunucu${servers.length ? " · " + servers.length : ""}`]
          ].map(([id, label]) => html`
            <button key=${id} type="button" role="tab" aria-selected=${sourceTab === id} onClick=${() => setSourceTab(id)}>${label}</button>
          `)}
        </div>

        <div class="gm-wcb-list">
          ${Array.isArray(selectedRepos) && selectedRepos.length > 1 && html`
            <div class="gm-wcb-group">
              <div class="gm-wcb-group-title">
                <span><${Icon} n="layers" s=${12}/> Seçili Depolar (${selectedRepos.length})</span>
              </div>
              <div style=${{ display: "flex", flexWrap: "wrap", gap: "6px", padding: "2px 4px 8px" }}>
                ${selectedRepos.map((item) => {
                  const rName = typeof item === "string" ? item : item?.repo || "";
                  if (!rName) return null;
                  const isAct = activeRepo === rName || Boolean(item?.isActive);
                  return html`<button key=${rName} type="button" class="gm-wcb-link" aria-label=${"Aktif depoya geç: " + rName} style=${{ padding: "4px 8px", borderRadius: "999px", border: "1px solid var(--spectrum-line)", fontWeight: isAct ? 700 : 500 }} onClick=${() => {
                    onSetActiveRepo?.(rName, item?.branch);
                    setOpenMenu(null);
                  }}>${rName}${isAct ? " · aktif" : ""}</button>`;
                })}
              </div>
            </div>
          `}
          ${!userId && html`
            <div class="gm-wcb-empty">
              <p>GitHub repolarına, kayıtlı projelerine ve sunucu dosyalarına tek tıkla geçmek için giriş yap.</p>
              <button type="button" class="btn s" onClick=${() => { setOpenMenu(null); onOpenAuth?.("Depo ve sunuculara erişmek için giriş yap."); }}>Giriş yap</button>
            </div>
          `}

          ${userId && (sourceTab === "all" || sourceTab === "github") && html`
            <div class="gm-wcb-group">
              <div class="gm-wcb-group-title">
                <span><${Icon} n="github" s=${12}/> GitHub Depoları</span>
                ${!ghLogin && html`<button type="button" class="gm-wcb-link" onClick=${() => { setOpenMenu(null); onConnectGithub?.(); }}>Bağla</button>`}
              </div>
              ${!ghLogin ? html`
                <button type="button" class="gm-wcb-row accent" onClick=${() => { setOpenMenu(null); onConnectGithub?.(); }}>
                  <${Icon} n="github" s=${15}/>
                  <span><b>GitHub hesabını bağla</b><small>Repolar ve dallar arasında anında geçiş yap</small></span>
                </button>
              ` : loadingSource && !repos.length ? html`
                <p class="gm-wcb-hint">Depolar yükleniyor…</p>
              ` : repoError ? html`
                <div class="gm-wcb-empty">
                  <p>${repoError}</p>
                  <button type="button" class="gm-wcb-link" onClick=${() => loadSources(true)}>Yeniden dene</button>
                </div>
              ` : !filteredRepos.length ? html`
                <p class="gm-wcb-hint">${query.trim() ? "Aramanla eşleşen GitHub deposu bulunamadı." : "Yazılabilir GitHub deposu bulunamadı."}</p>
              ` : filteredRepos.slice(0, sourceTab === "all" ? 6 : 30).map((r) => {
                const inMulti = selectedSet.has(String(r.full_name || "").toLowerCase());
                return html`<div key=${r.full_name} class=${"gm-wcb-row-wrap" + (activeRepo === r.full_name ? " active" : "")}>
                  <button
                    type="button"
                    class="gm-wcb-row"
                    onClick=${() => {
                      setOpenMenu(null);
                      onSelectRepo?.({ full_name: r.full_name, default_branch: r.default_branch || "main", branch: r.default_branch || "main" });
                    }}
                  >
                    <${Icon} n="github" s=${14}/>
                    <span>
                      <b>${r.full_name}</b>
                      <small>${r.default_branch || "main"}${r.private ? " · Özel" : " · Açık"}${inMulti ? " · Çoklu çalışmada" : ""}</small>
                    </span>
                    ${activeRepo === r.full_name && html`<${Icon} n="check" s=${14}/>`}
                  </button>
                  ${onToggleRepo && html`
                    <button
                      type="button"
                      class="gm-wcb-row-act"
                      aria-label=${inMulti ? (r.full_name + " çoklu çalışmadan çıkar") : (r.full_name + " çoklu çalışmaya ekle")}
                      title=${inMulti ? "Çoklu çalışmadan çıkar" : "Çoklu çalışmaya ekle"}
                      onClick=${() => onToggleRepo({ repo: r.full_name, kind: "github", branch: r.default_branch || "main", defaultBranch: r.default_branch || "main", description: r.description || "", private: !!r.private })}
                    >
                      <${Icon} n=${inMulti ? "check" : "plus"} s=${13}/>
                    </button>
                  `}
                  <button
                    type="button"
                    class="gm-wcb-row-act"
                    aria-label=${r.full_name + " dosyalarını sağ panelde aç"}
                    title="Dosyaları sağ panelde incele"
                    onClick=${() => {
                      setOpenMenu(null);
                      onOpenRepoFiles?.({ repo: r.full_name, branch: r.default_branch || "main" });
                    }}
                  >
                    <${Icon} n="folder" s=${13}/>
                  </button>
                </div>`;
              })}
            </div>
          `}

          ${userId && (sourceTab === "all" || sourceTab === "projects") && html`
            <div class="gm-wcb-group">
              <div class="gm-wcb-group-title">
                <span><${Icon} n="layers" s=${12}/> Gitmapp Projeleri</span>
                <button type="button" class="gm-wcb-link" onClick=${() => { setOpenMenu(null); onNewWork?.(); }}>+ Yeni</button>
              </div>
              ${!filteredApps.length ? html`
                <p class="gm-wcb-hint">Henüz kayıtlı proje yok.</p>
              ` : filteredApps.slice(0, sourceTab === "all" ? 5 : 25).map((app) => html`
                <button
                  key=${app.id}
                  type="button"
                  class=${"gm-wcb-row" + (activeAppId === app.id ? " active" : "")}
                  onClick=${() => {
                    setOpenMenu(null);
                    onSelectProject?.(app);
                  }}
                >
                  <${Icon} n="layout" s=${14}/>
                  <span>
                    <b>${app.title || "Adsız proje"}</b>
                    <small>${app.status === "published" ? "Yayında" : "Proje taslağı"}</small>
                  </span>
                  ${activeAppId === app.id && html`<${Icon} n="check" s=${14}/>`}
                </button>
              `)}
            </div>
          `}

          ${userId && (sourceTab === "all" || sourceTab === "servers") && html`
            <div class="gm-wcb-group">
              <div class="gm-wcb-group-title">
                <span><${Icon} n="server" s=${12}/> Sunucu Dosyaları</span>
                <button type="button" class="gm-wcb-link" onClick=${() => { setOpenMenu(null); onOpenServerFiles?.(null); }}>Yönet</button>
              </div>
              ${!filteredServers.length ? html`
                <button type="button" class="gm-wcb-row" onClick=${() => { setOpenMenu(null); onOpenServerFiles?.(null); }}>
                  <${Icon} n="server" s=${14}/>
                  <span><b>Sunucu / Hostinger dosyalarını aç</b><small>Sağ Sihirli Kutu’da dosya, DNS ve dağıtım yönet</small></span>
                </button>
              ` : filteredServers.slice(0, 10).map((srv) => html`
                <button
                  key=${srv.id}
                  type="button"
                  class="gm-wcb-row"
                  onClick=${() => {
                    setOpenMenu(null);
                    onOpenServerFiles?.(srv);
                  }}
                >
                  <${Icon} n="folder" s=${14}/>
                  <span>
                    <b>${srv.name || srv.domain || srv.host}</b>
                    <small>${srv.domain || srv.host || srv.provider} · Dosyaları sağ panelde aç</small>
                  </span>
                  <${Icon} n="chevRight" s=${13}/>
                </button>
              `)}
            </div>
          `}
        </div>
      </div>
    `;

    const renderBranchPopover = () => html`
      <div class="gm-wcb-pop gm-wcb-pop-sm" role="dialog" aria-label="Çalışma dalı seçimi">
        <div class="gm-wcb-pop-head">
          <strong class="gm-wcb-pop-title"><${Icon} n="branch" s=${14}/> Dal seç veya oluştur</strong>
          ${userId && html`
            <button type="button" class="gm-wcb-ib" aria-label="Dalları yenile" title="Yenile" onClick=${() => loadBranches(activeRepo, true)}>
              <${Icon} n="refresh" s=${13}/>
            </button>
          `}
        </div>

        <form class="gm-wcb-new-branch" onSubmit=${handleCreateBranch}>
          <input
            type="text"
            aria-label="Yeni dal adı"
            placeholder="Yeni dal adı (ör. tasarim-v2)"
            maxLength=${64}
            value=${newBranchName}
            onInput=${(e) => setNewBranchName(e.target.value)}
          />
          <button type="submit" class="btn s" disabled=${!newBranchName.trim()}>Aç</button>
        </form>

        <div class="gm-wcb-list">
          ${loadingBranches ? html`<p class="gm-wcb-hint">Dallar okunuyor…</p>` : branches.map((b) => html`
            <button
              key=${b.name}
              type="button"
              class=${"gm-wcb-row" + ((activeBranch || "main") === b.name ? " active" : "")}
              onClick=${() => {
                setOpenMenu(null);
                onSelectBranch?.({ repo: activeRepo || null, branch: b.name, isNew: false });
              }}
            >
              <${Icon} n="branch" s=${13}/>
              <span>
                <b>${b.name}</b>
                ${b.isDefault && html`<small>Varsayılan</small>`}
              </span>
              ${(activeBranch || "main") === b.name && html`<${Icon} n="check" s=${14}/>`}
            </button>
          `)}
        </div>

        <div class="gm-wcb-pop-foot">
          <button type="button" class="gm-wcb-foot-btn" onClick=${() => { setOpenMenu(null); onOpenBranchPanel?.(); }}>
            <${Icon} n="sliders" s=${13}/> Tüm dallar, farklar ve PR paneli
          </button>
        </div>
      </div>
    `;

    const renderProjectPopover = () => html`
      <div class="gm-wcb-pop gm-wcb-pop-sm" role="dialog" aria-label="Proje ve çalışma geçişi">
        <div class="gm-wcb-pop-head">
          <strong class="gm-wcb-pop-title"><${Icon} n="layers" s=${14}/> Çalışmalar & Projeler</strong>
          <button type="button" class="gm-wcb-link" onClick=${() => { setOpenMenu(null); onNewWork?.(); }}>+ Yeni çalışma</button>
        </div>
        <div class="gm-wcb-list">
          ${(!myApps || !myApps.length) ? html`
            <p class="gm-wcb-hint">Henüz kayıtlı proje yok. Yeni bir fikir yazarak başlayabilirsin.</p>
          ` : myApps.slice(0, 14).map((app) => html`
            <button
              key=${app.id}
              type="button"
              class=${"gm-wcb-row" + (activeAppId === app.id ? " active" : "")}
              onClick=${() => {
                setOpenMenu(null);
                onSelectProject?.(app);
              }}
            >
              <${Icon} n="layout" s=${14}/>
              <span><b>${app.title || "Adsız proje"}</b><small>${app.status === "published" ? "Yayında" : "Taslak"}</small></span>
              ${activeAppId === app.id && html`<${Icon} n="check" s=${14}/>`}
            </button>
          `)}
        </div>
      </div>
    `;

    if (variant === "composer") {
      return html`
        <div class="gm-wcb gm-wcb-composer" ref=${rootRef} role="region" aria-label="Başlangıç depo ve dal seçimi">
          <div class="gm-wcb-controls">
            <button
              type="button"
              class="gm-wcb-btn"
              aria-haspopup="dialog"
              aria-expanded=${openMenu === "source"}
              aria-label=${"Çalışma kaynağı veya repo seç · " + sourceLabel}
              onClick=${() => toggleMenu("source")}
            >
              <${Icon} n=${sourceIcon} s=${14}/>
              <span class="gm-wcb-lbl">${sourceLabel}</span>
              <${Icon} n="chevDown" s=${12}/>
            </button>

            <button
              type="button"
              class="gm-wcb-btn"
              aria-haspopup="dialog"
              aria-expanded=${openMenu === "branch"}
              aria-label=${"Çalışma dalı seç · " + branchLabel}
              onClick=${() => toggleMenu("branch")}
            >
              <${Icon} n="branch" s=${13}/>
              <span class="gm-wcb-lbl">${branchLabel}</span>
              <${Icon} n="chevDown" s=${12}/>
            </button>
          </div>

          <div class="gm-wcb-quick">
            ${activeRepo && html`
              <button
                type="button"
                class="gm-wcb-mini"
                title="Depo dosyalarını sağ panelde aç"
                aria-label="Depo dosyalarını sağ panelde aç"
                onClick=${() => onOpenRepoFiles?.({ repo: activeRepo, branch: activeBranch || "main" })}
              >
                <${Icon} n="code" s=${13}/>
                <span>Dosyalar</span>
              </button>
            `}
            <button
              type="button"
              class="gm-wcb-mini"
              title="Sunucu dosyalarını sağ Sihirli Kutu'da aç"
              aria-label="Sunucu dosyalarını sağ panelde aç"
              onClick=${() => onOpenServerFiles?.(null)}
            >
              <${Icon} n="server" s=${13}/>
              <span>Sunucu</span>
            </button>
          </div>

          ${openMenu === "source" && renderSourcePopover()}
          ${openMenu === "branch" && renderBranchPopover()}
        </div>
      `;
    }

    // variant === "header" — Antigravity / Codex tarzı üst pencere çalışma çubuğu
    return html`
      <div class="ag-ctx-strip gm-wcb gm-wcb-header" ref=${rootRef} role="region" aria-label="Aktif depo, proje, dal ve sunucu geçişi">
        <button
          type="button"
          class="ag-ctx-part gm-wcb-hbtn"
          aria-haspopup="dialog"
          aria-expanded=${openMenu === "source"}
          aria-label=${"Depo veya kaynak değiştir · " + sourceLabel}
          title="GitHub deposu, proje veya sunucu değiştir"
          onClick=${() => toggleMenu("source")}
        >
          <${Icon} n=${sourceIcon} s=${13}/>
          <span class="gm-wcb-lbl">${sourceLabel}</span>
          <${Icon} n="chevDown" s=${11}/>
        </button>

        <span class="ag-ctx-sep" aria-hidden="true">/</span>

        <button
          type="button"
          class="ag-ctx-part proj gm-wcb-hbtn"
          aria-haspopup="dialog"
          aria-expanded=${openMenu === "project"}
          aria-label=${"Proje veya çalışma değiştir · " + projectLabel}
          title=${projectLabel}
          onClick=${() => toggleMenu("project")}
        >
          <span class="gm-wcb-lbl">${projectLabel}</span>
          <${Icon} n="chevDown" s=${11}/>
        </button>

        <button
          type="button"
          class="ag-ctx-branch"
          aria-haspopup="dialog"
          aria-expanded=${openMenu === "branch"}
          aria-label=${"Dal değiştir · " + branchLabel}
          title="Dalları değiştir veya yeni dal aç"
          onClick=${() => toggleMenu("branch")}
        >
          <${Icon} n="branch" s=${11}/>
          <span>${branchLabel}</span>
          <${Icon} n="chevDown" s=${10}/>
        </button>

        <button
          type="button"
          class="gm-wcb-srv-pill"
          aria-label="Sunucu dosyalarını sağ panelde aç"
          title="Sunucu dosyaları ve hosting panelini sağda aç"
          onClick=${() => onOpenServerFiles?.(null)}
        >
          <${Icon} n="server" s=${12}/>
          <span>Sunucu</span>
        </button>

        ${busy && html`<span class="ag-ctx-live" title="Çalışma sürüyor"><i aria-hidden="true"></i><span>Çalışıyor</span></span>`}

        ${openMenu === "source" && renderSourcePopover()}
        ${openMenu === "branch" && renderBranchPopover()}
        ${openMenu === "project" && renderProjectPopover()}
      </div>
    `;
  }

  return { WorkspaceContextBar };
};
