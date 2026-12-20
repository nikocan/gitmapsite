/* Gitmapp Project Workspace (v9.52.21)
 * Antigravity tarzı Proje -> Sohbet (Project -> Conversations) istemci yardımcıları
 * ve yerel <dialog> bileşenleri: ProjectCreateDialog, MoveToProjectDialog.
 */
(function (root) {
  "use strict";

  const PROJECT_EMOJIS = ["📁", "🚀", "🛍️", "🌐", "🎮", "📱", "🧠", "⚡", "🎨", "🛠️"];
  const RESOURCE_KIND_LABELS = {
    github_repo: "GitHub",
    gitmapp_app: "Uygulama",
    server: "Sunucu",
    drive: "Drive",
    url: "Bağlantı",
    file: "Dosya"
  };

  function cacheKeyFor(account) {
    return "gm:projects:" + (account || "guest");
  }

  function convCacheKeyFor(account) {
    return "gm:convs:" + (account || "guest");
  }

  function readCachedProjects(LS, account) {
    if (!LS || typeof LS.get !== "function") return [];
    const data = LS.get(cacheKeyFor(account), []);
    return Array.isArray(data) ? data.filter((p) => p && typeof p === "object" && p.id && p.title) : [];
  }

  function writeCachedProjects(LS, account, list) {
    if (!LS || typeof LS.set !== "function") return false;
    const clean = Array.isArray(list) ? list.filter((p) => p && p.id && p.title).slice(0, 100) : [];
    return LS.set(cacheKeyFor(account), clean);
  }

  function readCachedConversations(LS, account) {
    if (!LS || typeof LS.get !== "function") return [];
    const data = LS.get(convCacheKeyFor(account), []);
    return Array.isArray(data) ? data.filter((c) => c && typeof c === "object" && c.id) : [];
  }

  function writeCachedConversations(LS, account, list) {
    if (!LS || typeof LS.set !== "function") return false;
    const clean = Array.isArray(list) ? list.filter((c) => c && c.id).slice(0, 200) : [];
    return LS.set(convCacheKeyFor(account), clean);
  }

  function mergeSessionsWithConversations({ sessions = [], conversations = [], projectsById = null } = {}) {
    const localList = Array.isArray(sessions) ? sessions.filter((s) => s && s.key) : [];
    const convList = Array.isArray(conversations) ? conversations.filter((c) => c && c.id && !c.archived) : [];
    if (!convList.length) return localList;

    const convsBySessionKey = new Map();
    for (const c of convList) {
      const sk = String(c.session_key || "").trim();
      if (!sk) continue;
      if (!convsBySessionKey.has(sk)) convsBySessionKey.set(sk, []);
      convsBySessionKey.get(sk).push(c);
    }

    const resolveProjName = (pid, fallback = "") => {
      if (pid && projectsById && typeof projectsById.get === "function") {
        const p = projectsById.get(pid);
        if (p && p.title) return p.title;
      }
      return fallback || "";
    };

    const result = [];
    const emittedConvIds = new Set();

    for (const s of localList) {
      const matching = convsBySessionKey.get(s.key) || [];
      if (matching.length === 1) {
        const c = matching[0];
        emittedConvIds.add(c.id);
        const pid = c.project_id !== undefined ? c.project_id : (s.projectId || null);
        result.push({
          ...s,
          convId: c.id,
          projectId: pid,
          projectName: resolveProjName(pid, s.projectName || ""),
          msgCount: Number(c.msg_count || 0),
          at: Math.max(Number(s.at || 0), Number(c.updated || 0)),
          u: Math.max(Number(s.u || s.at || 0), Number(c.updated || 0))
        });
      } else if (matching.length > 1) {
        // Aynı session_key altında birden fazla sohbet varsa her birini ayrı satır olarak göster
        for (const c of matching) {
          emittedConvIds.add(c.id);
          const pid = c.project_id !== undefined ? c.project_id : (s.projectId || null);
          result.push({
            ...s,
            key: "conv:" + c.id,
            convId: c.id,
            sessionKey: c.session_key || s.key,
            projectId: pid,
            projectName: resolveProjName(pid, s.projectName || ""),
            name: c.title || s.name || "Yeni sohbet",
            kind: c.kind || s.kind || "dev",
            status: c.status || s.status || "idle",
            branch: c.branch || s.git?.name || "",
            msgCount: Number(c.msg_count || 0),
            unread: !!c.unread,
            at: Number(c.updated || s.at || 0),
            u: Number(c.updated || s.u || s.at || 0),
            fromServer: true
          });
        }
      } else {
        result.push(s);
      }
    }

    for (const c of convList) {
      if (emittedConvIds.has(c.id)) continue;
      const pid = c.project_id || null;
      const pName = resolveProjName(pid, "");
      const proj = pid && projectsById && typeof projectsById.get === "function" ? projectsById.get(pid) : null;
      const appRes = proj && Array.isArray(proj.resources) ? proj.resources.find((r) => r.kind === "gitmapp_app") : null;
      const repoRes = proj && Array.isArray(proj.resources) ? proj.resources.find((r) => r.kind === "github_repo") : null;
      result.push({
        key: "conv:" + c.id,
        convId: c.id,
        sessionKey: c.session_key || "",
        projectId: pid,
        projectName: pName,
        appId: appRes ? appRes.ref : null,
        git: repoRes ? { source: "github", repo: repoRes.ref, name: c.branch || "main" } : null,
        name: c.title || "Yeni sohbet",
        title: c.title || "Yeni sohbet",
        prompt: c.preview || "",
        kind: c.kind || "chat",
        status: c.status || "idle",
        branch: c.branch || "",
        msgCount: Number(c.msg_count || 0),
        unread: !!c.unread,
        at: Number(c.updated || c.created || 0),
        u: Number(c.updated || c.created || 0),
        fromServer: true
      });
    }

    result.sort((a, b) => Number(b.u || b.at || 0) - Number(a.u || a.at || 0));
    return result;
  }

  function resolveNewChatAction(input = {}) {
    const {
      view = "",
      cp = false,
      studioHasProject = false,
      explicitKind = "",
      targetProject = null
    } = input || {};

    if (explicitKind === "new_project") {
      return { action: "new_project" };
    }
    if (targetProject && (targetProject.id || targetProject.projectId || targetProject.appId || targetProject.repo)) {
      return { action: "project_chat", project: targetProject };
    }
    if (view === "studio" && !cp && studioHasProject) {
      return { action: "project_chat", project: null };
    }
    return { action: "general_chat" };
  }

  function normalizeGroupKey(raw) {
    return String(raw || "").trim().toLocaleLowerCase("tr");
  }

  function mergeSidebarProjects({ workspaceProjects = [], organizedGroups = [], myApps = [] } = {}) {
    const projects = Array.isArray(workspaceProjects) ? workspaceProjects.filter((p) => p && p.id && !p.archived) : [];
    const groups = Array.isArray(organizedGroups) ? organizedGroups.filter(Boolean) : [];
    const appsById = new Map();
    for (const app of Array.isArray(myApps) ? myApps : []) {
      if (app && app.id) appsById.set(app.id, app);
    }

    const result = [];
    const byProjectId = new Map();
    const byLabel = new Map();

    // 1. Önce sunucudan / önbellekten gelen kalıcı projeleri ekle (boş projeler dâhil)
    for (const proj of projects) {
      const resources = Array.isArray(proj.resources) ? proj.resources : [];
      const appRes = resources.find((r) => r.kind === "gitmapp_app");
      const repoRes = resources.find((r) => r.kind === "github_repo");
      const entry = {
        key: "proj:" + proj.id,
        label: String(proj.title || "Proje").trim(),
        projectId: proj.id,
        emoji: proj.emoji || "📁",
        color: proj.color || "#5e5ce6",
        appId: appRes ? appRes.ref : null,
        repo: repoRes ? repoRes.ref : "",
        resources,
        resourceCount: resources.length,
        isProject: true,
        isUnassigned: false,
        items: [],
        latest: Number(proj.updated || proj.created || 0)
      };
      byProjectId.set(proj.id, entry);
      byLabel.set(normalizeGroupKey(entry.label), entry);
      result.push(entry);
    }

    const unassignedBuckets = [];

    // 2. organizedGroups içindeki sohbet gruplarını mevcut projelerle birleştir
    for (const g of groups) {
      const gItems = Array.isArray(g.items) ? g.items : [];
      const gLabel = String(g.label || "").trim();
      const lower = normalizeGroupKey(gLabel);
      const isLoose = !gLabel || lower === "proje dışı sohbetler" || lower === "hızlı sohbet" || lower === "taslaklar";

      let target = null;
      if (g.projectId && byProjectId.has(g.projectId)) {
        target = byProjectId.get(g.projectId);
      } else if (!isLoose && g.repo) {
        target = result.find((e) => e.repo && e.repo.toLowerCase() === String(g.repo).toLowerCase()) || null;
      } else if (!isLoose && g.appId) {
        target = result.find((e) => e.appId && e.appId === g.appId) || null;
      }
      if (!target && !isLoose && lower && byLabel.has(lower)) {
        target = byLabel.get(lower);
      }

      if (target) {
        const seen = new Set(target.items.map((x) => x.key));
        for (const item of gItems) {
          if (!seen.has(item.key)) {
            target.items.push(item);
            seen.add(item.key);
          }
        }
        const gLatest = Number(g.latest || 0);
        if (gLatest > target.latest) target.latest = gLatest;
        if (!target.appId && g.appId) target.appId = g.appId;
        if (!target.repo && g.repo) target.repo = g.repo;
      } else if (isLoose) {
        unassignedBuckets.push({
          key: g.key || (lower || "unassigned"),
          label: gLabel || "Proje dışı sohbetler",
          projectId: null,
          appId: null,
          repo: "",
          resources: [],
          resourceCount: 0,
          isProject: false,
          isUnassigned: true,
          items: [...gItems],
          latest: Number(g.latest || 0)
        });
      } else {
        const matchedApp = g.appId ? appsById.get(g.appId) : null;
        const entry = {
          key: g.key || ("grp:" + lower),
          label: gLabel || (matchedApp?.title || "Proje"),
          projectId: g.projectId || null,
          emoji: matchedApp?.emoji || "",
          color: matchedApp?.color || "",
          appId: g.appId || null,
          repo: g.repo || "",
          resources: [],
          resourceCount: 0,
          isProject: true,
          isUnassigned: false,
          items: [...gItems],
          latest: Number(g.latest || 0)
        };
        if (lower) byLabel.set(lower, entry);
        result.push(entry);
      }
    }

    // 3. Projeleri en son etkinliğe göre sırala, proje dışı sohbetleri en alta koy
    result.sort((a, b) => (b.latest - a.latest) || a.label.localeCompare(b.label, "tr"));

    // Proje dışı / taslak gruplarını en sona tek birleştirilmiş ya da ayrı sıra ile ekle
    const looseMerged = [];
    const looseByKey = new Map();
    for (const bucket of unassignedBuckets) {
      const k = normalizeGroupKey(bucket.label);
      if (!looseByKey.has(k)) {
        looseByKey.set(k, bucket);
        looseMerged.push(bucket);
      } else {
        const existing = looseByKey.get(k);
        const seen = new Set(existing.items.map((x) => x.key));
        for (const it of bucket.items) {
          if (!seen.has(it.key)) {
            existing.items.push(it);
            seen.add(it.key);
          }
        }
        if (bucket.latest > existing.latest) existing.latest = bucket.latest;
      }
    }
    looseMerged.sort((a, b) => {
      if (a.label === "Taslaklar" && b.label !== "Taslaklar") return -1;
      if (b.label === "Taslaklar" && a.label !== "Taslaklar") return 1;
      return b.latest - a.latest;
    });

    return [...result, ...looseMerged];
  }

  function slimMessage(m) {
    if (!m || typeof m !== "object") return null;
    const role = ["user", "assistant", "system", "tool"].includes(m.role) ? m.role : "assistant";
    const out = { role, content: String(m.content || "").slice(0, 12000) };
    if (m.id != null) out.id = String(m.id).slice(0, 80);
    if (m.ts != null && Number.isFinite(+m.ts)) out.ts = Math.round(+m.ts);
    if (m.err) out.err = true;
    if (m.stopped) out.stopped = true;
    if (m.log && typeof m.log === "object") {
      const log = {};
      if (typeof m.log.kind === "string") log.kind = m.log.kind.slice(0, 40);
      if (typeof m.log.job === "string") log.job = m.log.job.slice(0, 80);
      if (typeof m.log.summary === "string") log.summary = m.log.summary.slice(0, 400);
      if (m.log.running) log.running = true;
      if (m.log.cut) log.cut = true;
      if (Object.keys(log).length) out.log = log;
    }
    return out;
  }

  function buildConversationSyncPayload(input = {}) {
    const hasMsgs = Array.isArray(input.msgs);
    const msgs = hasMsgs ? input.msgs.slice(-60).map(slimMessage).filter(Boolean) : null;
    const firstUser = msgs ? msgs.find((m) => m.role === "user" && m.content.trim()) : null;
    const rawTitle = String(input.title || "").trim() || (firstUser ? firstUser.content.replace(/\s+/g, " ").trim().slice(0, 64) : "Yeni sohbet");
    const payload = {
      session_key: String(input.session_key ?? input.sessionKey ?? "").slice(0, 400),
      title: rawTitle.slice(0, 120),
      kind: ["chat", "dev", "kreator"].includes(input.kind) ? input.kind : "chat",
      branch: String(input.branch || "").slice(0, 160),
      work_mode: ["hizli", "planli", "ajan"].includes(input.work_mode ?? input.workMode) ? (input.work_mode ?? input.workMode) : "hizli",
      status: ["idle", "running", "waiting", "done", "error"].includes(input.status) ? input.status : "idle"
    };
    if (hasMsgs) payload.msgs = msgs;
    const id = input.id || input.chatId || "";
    if (id) payload.id = String(id).slice(0, 100);
    if (input.project_id !== undefined || input.projectId !== undefined) {
      const pid = input.project_id !== undefined ? input.project_id : input.projectId;
      payload.project_id = pid === null || pid === "" ? null : String(pid).slice(0, 120);
    }
    return payload;
  }

  function create({ React, html, Icon, api, toast }) {
    const { useState, useEffect, useRef } = React;

    function useNativeDialog(open, onClose) {
      const ref = useRef(null);
      useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (open) {
          if (!el.open && typeof el.showModal === "function") el.showModal();
        } else if (el.open && typeof el.close === "function") {
          el.close();
        }
      }, [open]);

      useEffect(() => {
        const el = ref.current;
        if (!el) return;
        const onCancel = (e) => {
          e.preventDefault();
          onClose?.();
        };
        const onNativeClose = () => onClose?.();
        el.addEventListener("cancel", onCancel);
        el.addEventListener("close", onNativeClose);
        return () => {
          el.removeEventListener("cancel", onCancel);
          el.removeEventListener("close", onNativeClose);
        };
      }, [onClose]);

      return ref;
    }

    function ProjectCreateDialog({
      open,
      auth,
      myApps = [],
      sourceSession = null,
      onClose,
      onCreated
    }) {
      const dialogRef = useNativeDialog(open, onClose);
      const inputRef = useRef(null);
      const [title, setTitle] = useState("");
      const [emoji, setEmoji] = useState("📁");
      const [resKind, setResKind] = useState("none");
      const [appId, setAppId] = useState("");
      const [repoRef, setRepoRef] = useState("");
      const [busy, setBusy] = useState(false);
      const [err, setErr] = useState("");

      useEffect(() => {
        if (!open) return;
        const suggested = sourceSession?.title || sourceSession?.name || "";
        setTitle(suggested ? String(suggested).slice(0, 80) : "");
        setEmoji(sourceSession?.emoji || "📁");
        setResKind(sourceSession?.git?.repo ? "github_repo" : sourceSession?.appId ? "gitmapp_app" : "none");
        setAppId(sourceSession?.appId || "");
        setRepoRef(sourceSession?.git?.repo || "");
        setErr("");
        setBusy(false);
        setTimeout(() => inputRef.current?.focus(), 40);
      }, [open, sourceSession?.key]);

      if (!open) return null;

      async function handleSubmit(e) {
        e.preventDefault();
        const cleanTitle = title.replace(/\s+/g, " ").trim();
        if (!cleanTitle) {
          setErr("Proje adı yaz.");
          inputRef.current?.focus();
          return;
        }
        const resources = [];
        if (resKind === "gitmapp_app" && appId) {
          const picked = (myApps || []).find((a) => a.id === appId);
          resources.push({ kind: "gitmapp_app", ref: appId, label: picked?.title || cleanTitle });
        } else if (resKind === "github_repo" && repoRef.trim()) {
          resources.push({ kind: "github_repo", ref: repoRef.trim(), label: repoRef.trim() });
        }

        setBusy(true);
        setErr("");
        try {
          if (auth?.user && typeof api === "function") {
            const body = {
              title: cleanTitle,
              emoji,
              resources,
              ...(sourceSession?.key ? { move_session_key: sourceSession.key, move_title: sourceSession.name || sourceSession.title || cleanTitle } : {})
            };
            const data = await api("POST", "/api/projects", body);
            toast?.(`“${data.project.title}” projesi oluşturuldu`);
            onCreated?.(data.project, sourceSession || null);
            onClose?.();
          } else {
            const now = Date.now();
            const localProject = {
              id: "local_" + Math.random().toString(36).slice(2, 10),
              title: cleanTitle,
              emoji,
              color: "#5e5ce6",
              description: "",
              resources,
              conversation_count: sourceSession ? 1 : 0,
              active_count: sourceSession ? 1 : 0,
              created: now,
              updated: now,
              localOnly: true
            };
            toast?.(`“${localProject.title}” bu cihazda oluşturuldu`);
            onCreated?.(localProject, sourceSession || null);
            onClose?.();
          }
        } catch (error) {
          setErr(error?.message || "Proje oluşturulamadı. Tekrar dene.");
        } finally {
          setBusy(false);
        }
      }

      return html`
        <dialog
          ref=${dialogRef}
          class="ag-proj-dialog"
          closedby="any"
          aria-labelledby="ag-proj-create-title"
          onClick=${(e) => { if (e.target === e.currentTarget) onClose?.(); }}
        >
          <form class="ag-proj-dialog-card" onSubmit=${handleSubmit}>
            <header class="ag-proj-dialog-head">
              <h2 id="ag-proj-create-title">Yeni proje</h2>
              <button type="button" class="ib" aria-label="Kapat" onClick=${onClose}>
                <${Icon} n="x" s=${16}/>
              </button>
            </header>
            <div class="ag-proj-dialog-body">
              <p class="ag-proj-dialog-sub">Proje; depolarını, uygulamalarını ve bu işe ait tüm sohbetleri tek yerde toplar.</p>
              ${sourceSession && html`
                <div class="ag-proj-note" role="status">
                  <${Icon} n="folder" s=${14}/>
                  <span>“${sourceSession.name || sourceSession.title || "Sohbet"}” yeni projeye taşınacak.</span>
                </div>
              `}
              <label class="ag-proj-field">
                <span>Proje adı</span>
                <input ref=${inputRef} type="text" maxLength="120" aria-label="Proje adı" placeholder="ör. Müşteri Portalı" value=${title} onInput=${(e) => setTitle(e.target.value)}/>
              </label>
              <div class="ag-proj-field">
                <span>Simge</span>
                <div class="ag-proj-emojis" role="radiogroup" aria-label="Proje simgesi">
                  ${PROJECT_EMOJIS.map((em) => html`
                    <button type="button" key=${em} role="radio" aria-checked=${emoji === em} aria-label=${"Simge " + em} class=${"ag-proj-emoji-btn" + (emoji === em ? " is-on" : "")} onClick=${() => setEmoji(em)}>${em}</button>
                  `)}
                </div>
              </div>
              <div class="ag-proj-field">
                <span>İlk kaynak (isteğe bağlı)</span>
                <div class="ag-proj-res-chips" role="radiogroup" aria-label="İlk kaynak türü">
                  <button type="button" role="radio" aria-checked=${resKind === "none"} class=${resKind === "none" ? "is-on" : ""} onClick=${() => setResKind("none")}>Şimdi ekleme</button>
                  <button type="button" role="radio" aria-checked=${resKind === "gitmapp_app"} class=${resKind === "gitmapp_app" ? "is-on" : ""} onClick=${() => setResKind("gitmapp_app")}>Gitmapp uygulaması</button>
                  <button type="button" role="radio" aria-checked=${resKind === "github_repo"} class=${resKind === "github_repo" ? "is-on" : ""} onClick=${() => setResKind("github_repo")}>GitHub deposu</button>
                </div>
              </div>
              ${resKind === "gitmapp_app" && html`
                <label class="ag-proj-field">
                  <span>Uygulama seç</span>
                  <select aria-label="Gitmapp uygulaması" value=${appId} onChange=${(e) => setAppId(e.target.value)}>
                    <option value="">Bir uygulama seç…</option>
                    ${(myApps || []).map((a) => html`<option key=${a.id} value=${a.id}>${a.title || "Adsız proje"}</option>`)}
                  </select>
                </label>
              `}
              ${resKind === "github_repo" && html`
                <label class="ag-proj-field">
                  <span>GitHub deposu</span>
                  <input type="text" aria-label="GitHub deposu" placeholder="ör. kullanici/proje" value=${repoRef} onInput=${(e) => setRepoRef(e.target.value)}/>
                </label>
              `}
              ${err && html`<p class="ag-proj-err" role="alert">${err}</p>`}
            </div>
            <footer class="ag-proj-dialog-foot">
              <button type="button" class="btn g s" onClick=${onClose} disabled=${busy}>Vazgeç</button>
              <button type="submit" class="btn s" disabled=${busy}>${busy ? "Oluşturuluyor…" : "Oluştur"}</button>
            </footer>
          </form>
        </dialog>
      `;
    }

    function MoveToProjectDialog({
      open,
      session = null,
      projects = [],
      onClose,
      onMove,
      onCreateFromSession
    }) {
      const dialogRef = useNativeDialog(open, onClose);
      const [busyId, setBusyId] = useState("");
      const [err, setErr] = useState("");

      useEffect(() => {
        if (!open) return;
        setBusyId("");
        setErr("");
      }, [open, session?.key]);

      if (!open || !session) return null;

      const currentProjId = session.projectId || null;
      const list = Array.isArray(projects) ? projects.filter((p) => p && !p.archived) : [];

      async function pick(project) {
        setBusyId(project ? project.id : "__none__");
        setErr("");
        try {
          await onMove?.(session, project);
          onClose?.();
        } catch (error) {
          setErr(error?.message || "Sohbet taşınamadı.");
        } finally {
          setBusyId("");
        }
      }

      return html`
        <dialog
          ref=${dialogRef}
          class="ag-proj-dialog"
          closedby="any"
          aria-labelledby="ag-proj-move-title"
          onClick=${(e) => { if (e.target === e.currentTarget) onClose?.(); }}
        >
          <div class="ag-proj-dialog-card">
            <header class="ag-proj-dialog-head">
              <h2 id="ag-proj-move-title">Projeye taşı</h2>
              <button type="button" class="ib" aria-label="Kapat" onClick=${onClose}>
                <${Icon} n="x" s=${16}/>
              </button>
            </header>
            <div class="ag-proj-dialog-body">
              <p class="ag-proj-dialog-sub">“${session.name || session.title || "Sohbet"}” için hedef proje seç.</p>
              <div class="ag-proj-pick-list" role="listbox" aria-label="Hedef projeler">
                ${list.length ? list.map((p) => {
                  const isCurrent = currentProjId === p.id;
                  const count = Array.isArray(p.resources) ? p.resources.length : 0;
                  return html`
                    <button type="button" key=${p.id} role="option" aria-selected=${isCurrent} disabled=${!!busyId} class=${"ag-proj-pick-row" + (isCurrent ? " is-on" : "")} onClick=${() => pick(p)}>
                      <span class="ag-proj-pick-ico" aria-hidden="true">${p.emoji || "📁"}</span>
                      <span class="ag-proj-pick-copy">
                        <b>${p.title}</b>
                        ${count > 0 && html`<small>${count} kaynak</small>`}
                      </span>
                      ${isCurrent && html`<${Icon} n="check" s=${15}/>`}
                    </button>
                  `;
                }) : html`<p class="ag-proj-empty">Henüz proje yok. Aşağıdan yeni bir proje oluşturabilirsin.</p>`}
                ${currentProjId && html`
                  <button type="button" role="option" aria-selected=${false} disabled=${!!busyId} class="ag-proj-pick-row is-detach" onClick=${() => pick(null)}>
                    <span class="ag-proj-pick-ico" aria-hidden="true"><${Icon} n="undo" s=${15}/></span>
                    <span class="ag-proj-pick-copy">
                      <b>Proje dışına al</b>
                      <small>Genel sohbetler arasına taşı</small>
                    </span>
                  </button>
                `}
              </div>
              <button type="button" class="btn g s ag-proj-convert-btn" disabled=${!!busyId} onClick=${() => { onClose?.(); onCreateFromSession?.(session); }}>
                <${Icon} n="plus" s=${15}/>
                <span>Yeni proje oluştur ve taşı</span>
              </button>
              ${err && html`<p class="ag-proj-err" role="alert">${err}</p>`}
            </div>
            <footer class="ag-proj-dialog-foot">
              <button type="button" class="btn g s" onClick=${onClose} disabled=${!!busyId}>Kapat</button>
            </footer>
          </div>
        </dialog>
      `;
    }

    function ProjectDetailDialog({
      open,
      project = null,
      auth,
      myApps = [],
      onClose,
      onUpdated,
      onDeleted
    }) {
      const dialogRef = useNativeDialog(open, onClose);
      const [title, setTitle] = useState("");
      const [emoji, setEmoji] = useState("📁");
      const [description, setDescription] = useState("");
      const [defaultMode, setDefaultMode] = useState("hizli");
      const [memory, setMemory] = useState("");
      const [resources, setResources] = useState([]);
      const [addKind, setAddKind] = useState("github_repo");
      const [addRef, setAddRef] = useState("");
      const [busy, setBusy] = useState(false);
      const [resBusy, setResBusy] = useState(false);
      const [confirmDelete, setConfirmDelete] = useState(false);
      const [err, setErr] = useState("");

      useEffect(() => {
        if (!open || !project) return;
        setTitle(String(project.title || ""));
        setEmoji(project.emoji || "📁");
        setDescription(String(project.description || ""));
        setDefaultMode(["hizli", "planli", "ajan"].includes(project.default_mode) ? project.default_mode : "hizli");
        setMemory(String(project.memory || ""));
        setResources(Array.isArray(project.resources) ? project.resources : []);
        setAddKind("github_repo");
        setAddRef("");
        setConfirmDelete(false);
        setErr("");
        setBusy(false);
        setResBusy(false);
      }, [open, project?.id]);

      if (!open || !project) return null;

      const isLocal = !!project.localOnly || !auth?.user || typeof api !== "function";

      async function handleAddResource() {
        const cleanRef = String(addRef || "").trim();
        if (!cleanRef) {
          setErr("Eklenecek kaynak bilgisini gir.");
          return;
        }
        setResBusy(true);
        setErr("");
        try {
          const pickedApp = addKind === "gitmapp_app" ? (myApps || []).find((a) => a.id === cleanRef) : null;
          const label = pickedApp?.title || cleanRef;
          if (!isLocal) {
            const data = await api("POST", `/api/projects/${encodeURIComponent(project.id)}/resources`, {
              kind: addKind,
              ref: cleanRef,
              label
            });
            setResources(Array.isArray(data?.project?.resources) ? data.project.resources : []);
            if (data?.project) onUpdated?.(data.project);
          } else {
            const next = [...resources, { id: "lres_" + Math.random().toString(36).slice(2, 9), kind: addKind, ref: cleanRef, label }];
            setResources(next);
            onUpdated?.({ ...project, resources: next });
          }
          setAddRef("");
          toast?.("Kaynak projeye eklendi");
        } catch (error) {
          setErr(error?.message || "Kaynak eklenemedi.");
        } finally {
          setResBusy(false);
        }
      }

      async function handleRemoveResource(resItem) {
        if (!resItem) return;
        setResBusy(true);
        setErr("");
        try {
          if (!isLocal) {
            const data = await api("DELETE", `/api/projects/${encodeURIComponent(project.id)}/resources/${encodeURIComponent(resItem.id)}`);
            setResources(Array.isArray(data?.project?.resources) ? data.project.resources : []);
            if (data?.project) onUpdated?.(data.project);
          } else {
            const next = resources.filter((r) => r.id !== resItem.id);
            setResources(next);
            onUpdated?.({ ...project, resources: next });
          }
        } catch (error) {
          setErr(error?.message || "Kaynak kaldırılamadı.");
        } finally {
          setResBusy(false);
        }
      }

      async function handleSave(e) {
        e.preventDefault();
        const cleanTitle = title.replace(/\s+/g, " ").trim();
        if (!cleanTitle) {
          setErr("Proje adı boş olamaz.");
          return;
        }
        setBusy(true);
        setErr("");
        try {
          if (!isLocal) {
            const data = await api("PATCH", `/api/projects/${encodeURIComponent(project.id)}`, {
              title: cleanTitle,
              emoji,
              description: description.trim(),
              default_mode: defaultMode,
              memory: memory.trim()
            });
            if (data?.project) onUpdated?.(data.project);
          } else {
            onUpdated?.({
              ...project,
              title: cleanTitle,
              emoji,
              description: description.trim(),
              default_mode: defaultMode,
              memory: memory.trim(),
              resources,
              updated: Date.now()
            });
          }
          toast?.("Proje ayarları kaydedildi");
          onClose?.();
        } catch (error) {
          setErr(error?.message || "Proje ayarları kaydedilemedi.");
        } finally {
          setBusy(false);
        }
      }

      async function handleDelete() {
        if (!confirmDelete) {
          setConfirmDelete(true);
          return;
        }
        setBusy(true);
        setErr("");
        try {
          if (!isLocal) {
            await api("DELETE", `/api/projects/${encodeURIComponent(project.id)}`);
          }
          toast?.(`“${project.title}” silindi · bağlı sohbetler korundu`);
          onDeleted?.(project.id);
          onClose?.();
        } catch (error) {
          setErr(error?.message || "Proje silinemedi.");
        } finally {
          setBusy(false);
        }
      }

      return html`
        <dialog
          ref=${dialogRef}
          class="ag-proj-dialog is-wide"
          closedby="any"
          aria-labelledby="ag-proj-detail-title"
          onClick=${(e) => { if (e.target === e.currentTarget) onClose?.(); }}
        >
          <form class="ag-proj-dialog-card" onSubmit=${handleSave}>
            <header class="ag-proj-dialog-head">
              <h2 id="ag-proj-detail-title">Proje ayarları</h2>
              <button type="button" class="ib" aria-label="Kapat" onClick=${onClose}>
                <${Icon} n="x" s=${16}/>
              </button>
            </header>
            <div class="ag-proj-dialog-body">
              <label class="ag-proj-field">
                <span>Proje adı</span>
                <input type="text" maxLength="120" aria-label="Proje adı" value=${title} onInput=${(e) => setTitle(e.target.value)}/>
              </label>
              <div class="ag-proj-field">
                <span>Simge</span>
                <div class="ag-proj-emojis" role="radiogroup" aria-label="Proje simgesi">
                  ${PROJECT_EMOJIS.map((em) => html`
                    <button type="button" key=${em} role="radio" aria-checked=${emoji === em} aria-label=${"Simge " + em} class=${"ag-proj-emoji-btn" + (emoji === em ? " is-on" : "")} onClick=${() => setEmoji(em)}>${em}</button>
                  `)}
                </div>
              </div>
              <label class="ag-proj-field">
                <span>Açıklama</span>
                <input type="text" maxLength="500" aria-label="Proje açıklaması" placeholder="Projenin kısa amacı" value=${description} onInput=${(e) => setDescription(e.target.value)}/>
              </label>
              <label class="ag-proj-field">
                <span>Varsayılan çalışma modu</span>
                <select aria-label="Varsayılan çalışma modu" value=${defaultMode} onChange=${(e) => setDefaultMode(e.target.value)}>
                  <option value="hizli">Hızlı</option>
                  <option value="planli">Plan</option>
                  <option value="ajan">Ajan</option>
                </select>
              </label>

              <div class="ag-proj-field">
                <span>Bağlı kaynaklar</span>
                ${resources.length > 0 ? html`
                  <div class="ag-proj-res-list" role="list" aria-label="Bağlı proje kaynakları">
                    ${resources.map((r) => html`
                      <div key=${r.id || (r.kind + ":" + r.ref)} class="ag-proj-res-item" role="listitem">
                        <span class="ag-proj-res-kind">${RESOURCE_KIND_LABELS[r.kind] || r.kind}</span>
                        <span class="ag-proj-res-label" title=${r.ref}>${r.label || r.ref}</span>
                        <button type="button" class="ib" aria-label="Kaynağı kaldır" title="Kaynağı kaldır" disabled=${resBusy} onClick=${() => handleRemoveResource(r)}>
                          <${Icon} n="trash" s=${14}/>
                        </button>
                      </div>
                    `)}
                  </div>
                ` : html`<p class="ag-proj-empty">Henüz bağlı kaynak yok.</p>`}
                <div class="ag-proj-add-row">
                  <select aria-label="Kaynak türü" value=${addKind} onChange=${(e) => { setAddKind(e.target.value); setAddRef(""); }}>
                    <option value="github_repo">GitHub</option>
                    <option value="gitmapp_app">Uygulama</option>
                    <option value="server">Sunucu</option>
                    <option value="drive">Drive</option>
                    <option value="url">Bağlantı</option>
                    <option value="file">Dosya</option>
                  </select>
                  ${addKind === "gitmapp_app" ? html`
                    <select aria-label="Kaynak adresi" value=${addRef} onChange=${(e) => setAddRef(e.target.value)}>
                      <option value="">Uygulama seç…</option>
                      ${(myApps || []).map((a) => html`<option key=${a.id} value=${a.id}>${a.title || "Adsız proje"}</option>`)}
                    </select>
                  ` : html`
                    <input type="text" aria-label="Kaynak adresi" placeholder=${addKind === "github_repo" ? "ör. kullanici/proje" : addKind === "url" ? "https://ornek.com" : "Kaynak adı veya yolu"} value=${addRef} onInput=${(e) => setAddRef(e.target.value)}/>
                  `}
                  <button type="button" class="btn g s" disabled=${resBusy || !addRef.trim()} onClick=${handleAddResource}>Ekle</button>
                </div>
              </div>

              <label class="ag-proj-field">
                <span>Proje kuralları ve hafızası</span>
                <textarea class="ag-proj-textarea" rows="4" maxLength="6000" aria-label="Proje kuralları ve hafızası" placeholder="Bu projede uyulacak kuralları, tasarım tercihlerini veya önemli notları yaz…" value=${memory} onInput=${(e) => setMemory(e.target.value)}></textarea>
                <small class="ag-proj-hint">Bu kurallar bu projedeki tüm Stüdyo ve Oti sohbetlerine otomatik olarak eklenir.</small>
              </label>

              ${err && html`<p class="ag-proj-err" role="alert">${err}</p>`}
            </div>
            <footer class="ag-proj-dialog-foot is-split">
              <button type="button" class=${"btn g s" + (confirmDelete ? " ag-proj-del-confirm" : "")} disabled=${busy} onClick=${handleDelete}>
                ${confirmDelete ? "Silmeyi onayla" : "Projeyi sil"}
              </button>
              <div class="ag-proj-foot-right">
                <button type="button" class="btn g s" onClick=${onClose} disabled=${busy}>Vazgeç</button>
                <button type="submit" class="btn s" disabled=${busy}>${busy ? "Kaydediliyor…" : "Kaydet"}</button>
              </div>
            </footer>
          </form>
        </dialog>
      `;
    }

    return {
      ProjectCreateDialog,
      MoveToProjectDialog,
      ProjectDetailDialog,
      RESOURCE_KIND_LABELS,
      resolveNewChatAction,
      mergeSidebarProjects,
      mergeSessionsWithConversations,
      buildConversationSyncPayload,
      readCachedProjects,
      writeCachedProjects,
      readCachedConversations,
      writeCachedConversations
    };
  }

  root.GitmappProjectWorkspace = {
    PROJECT_EMOJIS,
    RESOURCE_KIND_LABELS,
    resolveNewChatAction,
    mergeSidebarProjects,
    mergeSessionsWithConversations,
    buildConversationSyncPayload,
    readCachedProjects,
    writeCachedProjects,
    readCachedConversations,
    writeCachedConversations,
    create
  };
})(typeof window !== "undefined" ? window : globalThis);
