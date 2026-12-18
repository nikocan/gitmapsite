/* Gitmapp v6.74.0 — Antigravity Kod, Klasör Ağacı, Değişiklik İnceleme & Kaynak Konumu Alanı */
window.GitmappCodeWorkspace = function ({ React, html, Icon, api, copyText, toast }) {
  const { useState, useEffect, useMemo, useRef } = React;

  function fileBadge(path) {
    const p = String(path || "").toLowerCase();
    if (/\.html?$/.test(p)) return { cls: "html", txt: "</>" };
    if (/\.css$/.test(p)) return { cls: "css", txt: "{}" };
    if (/\.(m?js|jsx|ts|tsx)$/.test(p)) return { cls: "js", txt: "JS" };
    if (/\.json$/.test(p)) return { cls: "json", txt: "{}" };
    if (/\.(png|jpe?g|webp|gif|svg|ico)$/.test(p)) return { cls: "img", txt: "IMG" };
    return { cls: "txt", txt: "TXT" };
  }

  function formatBytes(n) {
    if (!n || n <= 0) return "0 B";
    if (n < 1024) return n + " B";
    return (n / 1024).toFixed(1) + " KB";
  }

  function extractSections(src) {
    const s = String(src || "");
    const styles = [];
    const scripts = [];
    const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
    const scriptRe = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = styleRe.exec(s))) if (m[1].trim()) styles.push(m[1].trim());
    while ((m = scriptRe.exec(s))) if (m[1].trim()) scripts.push(m[1].trim());
    return { css: styles.join("\n\n/* --- sonraki stil bloğu --- */\n\n"), js: scripts.join("\n\n// --- sonraki betik bloğu ---\n\n") };
  }

  function patchSectionIntoHtml(src, kind, nextContent) {
    const s = String(src || "");
    if (kind === "css") {
      const re = /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/i;
      if (re.test(s)) return s.replace(re, (_, a, _old, c) => `${a}\n${nextContent}\n${c}`);
      return /<\/head>/i.test(s) ? s.replace(/<\/head>/i, `<style>\n${nextContent}\n</style>\n</head>`) : `<style>\n${nextContent}\n</style>\n` + s;
    }
    if (kind === "js") {
      const re = /(<script\b(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/i;
      if (re.test(s)) return s.replace(re, (_, a, _old, c) => `${a}\n${nextContent}\n${c}`);
      return /<\/body>/i.test(s) ? s.replace(/<\/body>/i, `<script>\n${nextContent}\n</script>\n</body>`) : s + `\n<script>\n${nextContent}\n</script>`;
    }
    return nextContent;
  }

  // Hızlı ve okunaklı satır bazlı fark üretici (büyük dosyalarda da akıcı)
  function computeUnifiedDiff(beforeStr, afterStr) {
    const a = String(beforeStr ?? "").split("\n");
    const b = String(afterStr ?? "").split("\n");
    if (beforeStr === afterStr) {
      return {
        add: 0, del: 0,
        rows: b.map((text, idx) => ({ type: "ctx", oldLn: idx + 1, newLn: idx + 1, text }))
      };
    }
    // Ortak önek ve sonek kırpma (performans için çok kritik)
    let p = 0;
    const minLen = Math.min(a.length, b.length);
    while (p < minLen && a[p] === b[p]) p++;
    let s = 0;
    while (s < minLen - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;

    const rows = [];
    for (let i = 0; i < p; i++) rows.push({ type: "ctx", oldLn: i + 1, newLn: i + 1, text: a[i] });

    const midA = a.slice(p, a.length - s);
    const midB = b.slice(p, b.length - s);
    let add = 0, del = 0;

    if (midA.length * midB.length <= 260000) {
      const n = midA.length, m = midB.length;
      const dp = new Int32Array((n + 1) * (m + 1));
      const W = m + 1;
      for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
          dp[i * W + j] = midA[i] === midB[j]
            ? dp[(i + 1) * W + (j + 1)] + 1
            : Math.max(dp[(i + 1) * W + j], dp[i * W + (j + 1)]);
        }
      }
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (midA[i] === midB[j]) {
          rows.push({ type: "ctx", oldLn: p + i + 1, newLn: p + j + 1, text: midA[i] });
          i++; j++;
        } else if (dp[(i + 1) * W + j] >= dp[i * W + (j + 1)]) {
          rows.push({ type: "del", oldLn: p + i + 1, newLn: null, text: midA[i] });
          del++; i++;
        } else {
          rows.push({ type: "add", oldLn: null, newLn: p + j + 1, text: midB[j] });
          add++; j++;
        }
      }
      while (i < n) { rows.push({ type: "del", oldLn: p + i + 1, newLn: null, text: midA[i++] }); del++; }
      while (j < m) { rows.push({ type: "add", oldLn: null, newLn: p + j + 1, text: midB[j++] }); add++; }
    } else {
      for (let i = 0; i < midA.length; i++) { rows.push({ type: "del", oldLn: p + i + 1, newLn: null, text: midA[i] }); del++; }
      for (let j = 0; j < midB.length; j++) { rows.push({ type: "add", oldLn: null, newLn: p + j + 1, text: midB[j] }); add++; }
    }

    for (let k = 0; k < s; k++) {
      rows.push({ type: "ctx", oldLn: a.length - s + k + 1, newLn: b.length - s + k + 1, text: a[a.length - s + k] });
    }
    return { add, del, rows };
  }

  // Değişmeyen uzun blokları "+4214 satır daha" olarak katla (IMG_1298 referansı)
  function buildDiffBlocks(rows, expandedMap) {
    const context = 3;
    const keep = new Uint8Array(rows.length);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].type !== "ctx") {
        for (let k = Math.max(0, i - context); k <= Math.min(rows.length - 1, i + context); k++) keep[k] = 1;
      }
    }
    if (!rows.some((r) => r.type !== "ctx")) {
      return [{ kind: "lines", start: 0, items: rows.slice(0, 600) }];
    }
    const blocks = [];
    let i = 0;
    while (i < rows.length) {
      if (keep[i]) {
        const start = i;
        const items = [];
        while (i < rows.length && keep[i]) items.push(rows[i++]);
        blocks.push({ kind: "lines", start, items });
      } else {
        const start = i;
        while (i < rows.length && !keep[i]) i++;
        const end = i;
        const count = end - start;
        const key = `${start}-${end}`;
        const exp = expandedMap[key] || { top: 0, bot: 0, all: false };
        if (count <= 6 || exp.all || exp.top + exp.bot >= count) {
          blocks.push({ kind: "lines", start, items: rows.slice(start, end) });
        } else {
          if (exp.top > 0) blocks.push({ kind: "lines", start, items: rows.slice(start, start + exp.top) });
          const remain = count - exp.top - exp.bot;
          blocks.push({ kind: "fold", key, remain, start: start + exp.top, end: end - exp.bot });
          if (exp.bot > 0) blocks.push({ kind: "lines", start: end - exp.bot, items: rows.slice(end - exp.bot, end) });
        }
      }
    }
    return blocks;
  }

  function CodeWorkspace({
    htmlSource = "",
    previousSource = "",
    savedSource = "",
    projectTitle = "Yeni Proje",
    appId = null,
    assets = {},
    media = [],
    gitContext = null,
    vcSource = "gitmapp",
    auth = {},
    initialMode = "code", // "code" | "review"
    saving = false,
    busy = false,
    onUpdateHtml,
    onRevertHtml,
    onSave,
    onOpenCommit,
    onAskAI,
    onOpenServer,
    onOpenAuth
  }) {
    const [mode, setMode] = useState(initialMode === "review" ? "review" : "code");
    const [diffScope, setDiffScope] = useState("uncommitted"); // "uncommitted" | "previous"
    const [railTab, setRailTab] = useState(initialMode === "review" ? "changes" : "folders");
    const [railOpen, setRailOpen] = useState(() => typeof window !== "undefined" ? window.innerWidth >= 780 : true);
    const [fullscreen, setFullscreen] = useState(false);
    const [commitMenu, setCommitMenu] = useState(false);
    const [findOpen, setFindOpen] = useState(false);
    const [findQuery, setFindQuery] = useState("");
    const [expandedFolds, setExpandedFolds] = useState({});
    const [stagedPaths, setStagedPaths] = useState([]);

    // Klasör ağacı aç/kapa durumu
    const [openGroups, setOpenGroups] = useState({ local: true, github: false, server: false });
    const [openDirs, setOpenDirs] = useState({ "/": true, "styles": true, "scripts": true, "assets": false });

    // Aktif seçili dosya: { id, source: "local"|"cloud"|"github"|"hostinger"|"server", sourceLabel, path, dir, name, kind, content, beforeContent, virtualKind, imageUrl, serverId }
    const [activePath, setActivePath] = useState("index.html");
    const [activeSource, setActiveSource] = useState("workspace"); // "workspace" | "github" | "server"

    // Canlı düzenleme durumu
    const [editing, setEditing] = useState(false);
    const [draftCode, setDraftCode] = useState("");
    const [savingRemote, setSavingRemote] = useState(false);

    // GitHub canlı depo ağacı durumu
    const [ghRepos, setGhRepos] = useState([]);
    const [ghRepo, setGhRepo] = useState("");
    const [ghBranch, setGhBranch] = useState("main");
    const [ghItems, setGhItems] = useState([]);
    const [ghBusy, setGhBusy] = useState(false);
    const [ghFileCache, setGhFileCache] = useState({}); // { "repo:path": content }

    // Sunucu / Hostinger dosya ağacı durumu
    const [servers, setServers] = useState([]);
    const [selectedServerId, setSelectedServerId] = useState("");
    const [serverFiles, setServerFiles] = useState([]);
    const [serverBusy, setServerBusy] = useState(false);

    const dropRef = useRef(null);

    useEffect(() => {
      if (initialMode === "review") {
        setMode("review");
        setRailTab("changes");
      } else if (initialMode === "code") {
        setMode("code");
      }
    }, [initialMode]);

    useEffect(() => {
      const onKey = (e) => {
        if (e.key === "Escape") {
          if (commitMenu) setCommitMenu(false);
          else if (findOpen) setFindOpen(false);
          else if (fullscreen) setFullscreen(false);
        } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f" && document.activeElement?.closest?.(".gm-cw")) {
          e.preventDefault();
          setFindOpen(true);
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [commitMenu, findOpen, fullscreen]);

    useEffect(() => {
      if (!commitMenu) return;
      const close = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setCommitMenu(false); };
      addEventListener("pointerdown", close);
      return () => removeEventListener("pointerdown", close);
    }, [commitMenu]);

    // Kullanıcı giriş yaptıysa bağlı sunucuları ve GitHub depolarını hafifçe çek
    useEffect(() => {
      if (!auth?.user || !api) return;
      let alive = true;
      api("GET", "/api/me/servers").then((j) => {
        if (!alive || !j) return;
        const list = Array.isArray(j.servers) ? j.servers : [];
        setServers(list);
        if (list.length && !selectedServerId) setSelectedServerId(list[0].id);
      }).catch(() => {});
      if (auth.user.github) {
        api("GET", "/api/me/github/repos").then((j) => {
          if (!alive || !j) return;
          const repos = Array.isArray(j.repos) ? j.repos : [];
          setGhRepos(repos);
          if (repos.length && !ghRepo) {
            setGhRepo(repos[0].full_name);
            setGhBranch(repos[0].default_branch || "main");
          }
        }).catch(() => {});
      }
      return () => { alive = false; };
    }, [auth?.user?.id, auth?.user?.github]);

    // GitHub grubu açılınca veya depo değişince ağaç çek
    useEffect(() => {
      if (!openGroups.github || !ghRepo || !auth?.user?.github || !api) return;
      let alive = true;
      setGhBusy(true);
      api("GET", `/api/me/github/tree?repo=${encodeURIComponent(ghRepo)}&branch=${encodeURIComponent(ghBranch || "main")}`)
        .then((j) => { if (alive && j) { setGhItems(j.items || []); if (j.branch) setGhBranch(j.branch); } })
        .catch(() => { if (alive) setGhItems([]); })
        .finally(() => { if (alive) setGhBusy(false); });
      return () => { alive = false; };
    }, [openGroups.github, ghRepo, ghBranch, auth?.user?.github]);

    // Sunucu grubu açılınca veya sunucu seçilince dosya ağacı çek
    useEffect(() => {
      if (!openGroups.server || !selectedServerId || !auth?.user || !api) return;
      let alive = true;
      setServerBusy(true);
      api("GET", `/api/me/servers/${encodeURIComponent(selectedServerId)}/files`)
        .then((j) => { if (alive && j) setServerFiles(j.files || []); })
        .catch(() => { if (alive) setServerFiles([]); })
        .finally(() => { if (alive) setServerBusy(false); });
      return () => { alive = false; };
    }, [openGroups.server, selectedServerId, auth?.user?.id]);

    // Mevcut proje için sanal çoklu-dosya yapısı (index.html + styles/main.css + scripts/app.js + assets/*)
    const baseComparisonHtml = diffScope === "previous"
      ? (previousSource || savedSource || "")
      : (savedSource || previousSource || "");

    const workspaceFiles = useMemo(() => {
      const curSec = extractSections(htmlSource);
      const oldSec = extractSections(baseComparisonHtml);
      const originType = gitContext?.source === "github" || vcSource === "github"
        ? "github"
        : appId ? "cloud" : "local";
      const originLabel = originType === "github"
        ? `GitHub · ${gitContext?.name || "main"}`
        : originType === "cloud" ? "Gitmapp Bulutu" : "Yerel Depo";

      const items = [
        {
          path: "index.html", dir: "/", name: "index.html", virtualKind: "html",
          source: originType, sourceLabel: originLabel,
          content: htmlSource || "", beforeContent: baseComparisonHtml,
          size: (htmlSource || "").length,
          status: !baseComparisonHtml ? "A" : htmlSource !== baseComparisonHtml ? "M" : ""
        }
      ];
      if (curSec.css || oldSec.css) {
        items.push({
          path: "styles/main.css", dir: "styles", name: "main.css", virtualKind: "css",
          source: originType, sourceLabel: originLabel,
          content: curSec.css, beforeContent: oldSec.css,
          size: curSec.css.length,
          status: !oldSec.css && curSec.css ? "A" : curSec.css !== oldSec.css ? "M" : ""
        });
      }
      if (curSec.js || oldSec.js) {
        items.push({
          path: "scripts/app.js", dir: "scripts", name: "app.js", virtualKind: "js",
          source: originType, sourceLabel: originLabel,
          content: curSec.js, beforeContent: oldSec.js,
          size: curSec.js.length,
          status: !oldSec.js && curSec.js ? "A" : curSec.js !== oldSec.js ? "M" : ""
        });
      }
      Object.entries(assets || {}).forEach(([k, url]) => {
        const nm = k.toLowerCase().replace(/_/g, "-") + ".png";
        items.push({
          path: "assets/" + nm, dir: "assets", name: nm, virtualKind: "img",
          source: originType, sourceLabel: originLabel,
          content: "", beforeContent: "", imageUrl: url, size: String(url || "").length, status: ""
        });
      });
      (media || []).slice(0, 6).forEach((m, idx) => {
        const nm = (m.name || `gorsel-${idx + 1}.png`).replace(/[^\w.-]/g, "_");
        if (!items.some((x) => x.path === "assets/" + nm)) {
          items.push({
            path: "assets/" + nm, dir: "assets", name: nm, virtualKind: "img",
            source: originType, sourceLabel: originLabel,
            content: "", beforeContent: "", imageUrl: m.url || m.thumb, size: 0, status: "A"
          });
        }
      });
      return items;
    }, [htmlSource, baseComparisonHtml, assets, media, appId, gitContext, vcSource]);

    const changedFiles = useMemo(() => {
      const wsChanged = workspaceFiles.filter((f) => f.status === "M" || f.status === "A");
      const srvChanged = serverFiles
        .filter((f) => f.kind === "file" && ["added", "modified", "deployed"].includes(f.status))
        .map((f) => {
          const srv = servers.find((s) => s.id === selectedServerId);
          const segs = f.path.split("/").filter(Boolean);
          return {
            path: f.path, dir: "/" + segs.slice(0, -1).join("/"), name: segs.at(-1) || f.path,
            source: srv?.provider === "hostinger" ? "hostinger" : "server",
            sourceLabel: srv ? `${srv.name} (${srv.provider === "hostinger" ? "Hostinger" : "Sunucu"})` : "Sunucu",
            content: f.preview || "", beforeContent: "", size: f.size || 0,
            status: f.status === "added" ? "A" : "M", serverId: selectedServerId, isServer: true
          };
        });
      return [...wsChanged, ...srvChanged];
    }, [workspaceFiles, serverFiles, servers, selectedServerId]);

    const activeFile = useMemo(() => {
      if (activeSource === "github") {
        const key = ghRepo + ":" + activePath;
        const segs = activePath.split("/").filter(Boolean);
        return {
          path: activePath, dir: segs.length > 1 ? segs.slice(0, -1).join("/") : "/",
          name: segs.at(-1) || activePath,
          source: "github", sourceLabel: `GitHub · ${ghRepo} (${ghBranch})`,
          content: ghFileCache[key] ?? "", beforeContent: ghFileCache[key] ?? "",
          readOnly: true, virtualKind: "remote"
        };
      }
      if (activeSource === "server") {
        const sf = serverFiles.find((f) => f.path === activePath);
        const srv = servers.find((s) => s.id === selectedServerId);
        const segs = activePath.split("/").filter(Boolean);
        return {
          path: activePath, dir: "/" + segs.slice(0, -1).join("/"),
          name: segs.at(-1) || activePath,
          source: srv?.provider === "hostinger" ? "hostinger" : "server",
          sourceLabel: srv ? `${srv.provider === "hostinger" ? "Hostinger" : "Sunucu"} · ${srv.name}` : "Sunucu",
          content: sf?.preview ?? "", beforeContent: sf?.preview ?? "",
          size: sf?.size || 0, serverId: selectedServerId, virtualKind: "server"
        };
      }
      return workspaceFiles.find((f) => f.path === activePath) || workspaceFiles[0];
    }, [activeSource, activePath, workspaceFiles, ghRepo, ghBranch, ghFileCache, serverFiles, servers, selectedServerId]);

    const diffData = useMemo(() => {
      if (!activeFile || activeFile.virtualKind === "img") return { add: 0, del: 0, rows: [] };
      return computeUnifiedDiff(activeFile.beforeContent ?? "", activeFile.content ?? "");
    }, [activeFile?.beforeContent, activeFile?.content, activeFile?.virtualKind]);

    const diffBlocks = useMemo(() => buildDiffBlocks(diffData.rows, expandedFolds), [diffData.rows, expandedFolds]);

    const codeLines = useMemo(() => String(activeFile?.content || "").split("\n"), [activeFile?.content]);
    const searchHits = useMemo(() => {
      const q = findQuery.trim().toLowerCase();
      if (!q) return new Set();
      const s = new Set();
      codeLines.forEach((line, idx) => { if (line.toLowerCase().includes(q)) s.add(idx + 1); });
      return s;
    }, [codeLines, findQuery]);

    function openWorkspaceFile(path, openInMode) {
      setActiveSource("workspace");
      setActivePath(path);
      setEditing(false);
      setExpandedFolds({});
      if (openInMode) setMode(openInMode);
      if (typeof window !== "undefined" && window.innerWidth < 780) setRailOpen(false);
    }

    async function openGithubFile(path) {
      setActiveSource("github");
      setActivePath(path);
      setEditing(false);
      setMode("code");
      if (typeof window !== "undefined" && window.innerWidth < 780) setRailOpen(false);
      const key = ghRepo + ":" + path;
      if (ghFileCache[key] != null) return;
      try {
        const j = await api("GET", `/api/me/github/file?repo=${encodeURIComponent(ghRepo)}&path=${encodeURIComponent(path)}&ref=${encodeURIComponent(ghBranch)}`);
        setGhFileCache((prev) => ({ ...prev, [key]: j.content || "" }));
      } catch (e) {
        toast?.(e.message || "GitHub dosyası açılamadı");
      }
    }

    function openServerFile(path) {
      setActiveSource("server");
      setActivePath(path);
      setEditing(false);
      setMode("code");
      if (typeof window !== "undefined" && window.innerWidth < 780) setRailOpen(false);
    }

    function startEdit() {
      if (!activeFile || activeFile.readOnly || activeFile.virtualKind === "img") return;
      setDraftCode(activeFile.content || "");
      setEditing(true);
      setMode("code");
    }

    async function applyEdit() {
      if (!activeFile) return;
      if (activeSource === "server" && activeFile.serverId) {
        setSavingRemote(true);
        try {
          await api("PUT", `/api/me/servers/${encodeURIComponent(activeFile.serverId)}/files`, {
            path: activeFile.path, kind: "file", content: draftCode
          });
          setServerFiles((prev) => prev.map((f) => f.path === activeFile.path ? { ...f, preview: draftCode, size: draftCode.length, status: "modified" } : f));
          setEditing(false);
          toast?.(`${activeFile.name} sunucu çalışma alanına kaydedildi`);
        } catch (e) {
          toast?.(e.message || "Dosya kaydedilemedi");
        } finally {
          setSavingRemote(false);
        }
        return;
      }
      if (!onUpdateHtml) return;
      const nextHtml = activeFile.virtualKind === "html"
        ? draftCode
        : patchSectionIntoHtml(htmlSource, activeFile.virtualKind, draftCode);
      onUpdateHtml(nextHtml, `${activeFile.path} düzenlendi`);
      setEditing(false);
    }

    function toggleStage(path) {
      setStagedPaths((prev) => prev.includes(path) ? prev.filter((x) => x !== path) : [...prev, path]);
    }

    function expandFold(key, dir) {
      setExpandedFolds((prev) => {
        const cur = prev[key] || { top: 0, bot: 0, all: false };
        if (dir === "all") return { ...prev, [key]: { ...cur, all: true } };
        if (dir === "top") return { ...prev, [key]: { ...cur, top: cur.top + 10 } };
        return { ...prev, [key]: { ...cur, bot: cur.bot + 10 } };
      });
    }

    function downloadActiveFile() {
      if (!activeFile) return;
      try {
        const blob = new Blob([activeFile.content || ""], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = activeFile.name || "dosya.txt";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      } catch {
        toast?.("Dosya indirilemedi");
      }
    }

    const badge = fileBadge(activeFile?.path);
    const stagedList = changedFiles.filter((f) => stagedPaths.includes(f.path));
    const unstagedList = changedFiles.filter((f) => !stagedPaths.includes(f.path));
    const pathSegments = String(activeFile?.path || "index.html").split("/").filter(Boolean);

    const originIcon = activeFile?.source === "github" ? "github" : activeFile?.source === "hostinger" || activeFile?.source === "server" ? "server" : activeFile?.source === "cloud" ? "cloud" : "folder";

    return html`<div class=${"gm-cw" + (fullscreen ? " is-fullscreen" : "")} role="region" aria-label="Kod ve dosya çalışma alanı">
      <!-- Bölümün kendi sade üst bağlam çubuğu (ikon/menü yorgunluğu yok) -->
      <div class="gm-cw-bar" role="toolbar" aria-label="Kod alanı kontrolleri">
        <div class="gm-cw-bar-l">
          <div class="gm-cw-seg" role="tablist" aria-label="Kod görünüm modu">
            <button type="button" role="tab" aria-selected=${mode === "review"} class=${mode === "review" ? "on" : ""} onClick=${() => { setMode("review"); setEditing(false); setRailTab("changes"); }}>
              <span>İncele</span>
              ${changedFiles.length > 0 && html`<span class="gm-cw-cnt">${changedFiles.length}</span>`}
            </button>
            <button type="button" role="tab" aria-selected=${mode === "code"} class=${mode === "code" ? "on" : ""} onClick=${() => setMode("code")}>
              <span>Kod</span>
            </button>
          </div>
          ${mode === "review" && html`<select class="gm-cw-select" aria-label="Karşılaştırma kapsamı" value=${diffScope} onChange=${(e) => { setDiffScope(e.target.value); setExpandedFolds({}); }}>
            <option value="uncommitted">Kaydedilmemiş</option>
            <option value="previous">Önceki sürümle</option>
          </select>`}
          <button type="button" class="gm-cw-origin" data-src=${activeFile?.source || "local"} title="Dosyanın bulunduğu konum · kaynak değiştirmek için tıkla" onClick=${() => { setRailOpen(true); setRailTab("folders"); }}>
            <${Icon} n=${originIcon} s=${13}/>
            <span>${activeFile?.sourceLabel || "Yerel Depo"}</span>
          </button>
        </div>

        <div class="gm-cw-bar-r">
          ${window.GitmappInfoHelp?.render?.("code")}
          <div class="gm-cw-split" ref=${dropRef}>
            <button type="button" class="gm-cw-commit-main" disabled=${busy || saving || !htmlSource} onClick=${() => (gitContext || vcSource === "github") && onOpenCommit ? onOpenCommit() : onSave?.()}>
              ${saving ? "Kaydediliyor…" : (gitContext || vcSource === "github") ? "Commit" : "Kaydet"}
            </button>
            <button type="button" class="gm-cw-commit-caret" aria-label="Kayıt ve dağıtım seçenekleri" aria-expanded=${commitMenu} disabled=${busy || saving} onClick=${() => setCommitMenu((v) => !v)}>
              <${Icon} n="chevDown" s=${14}/>
            </button>
            ${commitMenu && html`<div class="gm-cw-drop" role="menu">
              <button type="button" role="menuitem" onClick=${() => { setCommitMenu(false); onSave?.(); }}>
                <${Icon} n="save" s=${15}/>
                <span><b>Hesaba kaydet</b><small>Gitmapp bulutuna kaydet</small></span>
              </button>
              <button type="button" role="menuitem" onClick=${() => { setCommitMenu(false); onOpenCommit?.("gitmapp"); }}>
                <${Icon} n="branch" s=${15}/>
                <span><b>Dalda commit oluştur</b><small>Yerel sürüm geçmişine ekle</small></span>
              </button>
              <button type="button" role="menuitem" onClick=${() => { setCommitMenu(false); onOpenCommit?.("github"); }}>
                <${Icon} n="github" s=${15}/>
                <span><b>GitHub'a gönder / PR</b><small>Depo ve dal eşitlemesi</small></span>
              </button>
              <button type="button" role="menuitem" onClick=${() => { setCommitMenu(false); onOpenServer?.("deploy"); }}>
                <${Icon} n="server" s=${15}/>
                <span><b>Hostinger / Sunucuya yükle</b><small>Sunucu çalışma alanında yayınla</small></span>
              </button>
            </div>`}
          </div>

          <button type="button" class=${"gm-cw-ib" + (findOpen ? " on" : "")} aria-label="Kodda ara" title="Kod içinde ara (⌘/Ctrl+F)" onClick=${() => setFindOpen((v) => !v)}>
            <${Icon} n="search" s=${16}/>
          </button>
          <button type="button" class=${"gm-cw-ib" + (railOpen ? " on" : "")} aria-label="Dosya ve değişiklik panelini aç/kapat" title="Klasörler ve Değişiklikler paneli" aria-expanded=${railOpen} onClick=${() => setRailOpen((v) => !v)}>
            <${Icon} n="panelR" s=${16}/>
          </button>
          <button type="button" class=${"gm-cw-ib" + (fullscreen ? " on" : "")} aria-label=${fullscreen ? "Tam ekrandan çık" : "Kod alanını tam ekran yap"} title=${fullscreen ? "Tam ekrandan çık (Esc)" : "Tam ekran"} onClick=${() => setFullscreen((v) => !v)}>
            <${Icon} n=${fullscreen ? "x" : "expand"} s=${16}/>
          </button>
        </div>
      </div>

      <!-- Dosya içi arama çubuğu -->
      ${findOpen && html`<div class="gm-cw-find" role="search">
        <${Icon} n="search" s=${14}/>
        <input type="search" aria-label="Dosya içinde ara" placeholder="Kod satırı, sınıf veya fonksiyon ara…" value=${findQuery} onInput=${(e) => setFindQuery(e.target.value)}/>
        <span class="gm-cw-find-meta">${findQuery.trim() ? `${searchHits.size} eşleşme` : `${codeLines.length} satır`}</span>
        <button type="button" class="gm-cw-ib" aria-label="Aramayı kapat" onClick=${() => { setFindOpen(false); setFindQuery(""); }}><${Icon} n="x" s=${14}/></button>
      </div>`}

      <!-- Ana Bölünmüş Çalışma Alanı -->
      <div class="gm-cw-body">
        <div class="gm-cw-main">
          <!-- Aktif Dosya Başlığı ve Hiyerarşi Breadcrumb ("hangi dosya neyin içinde") -->
          <div class="gm-cw-filehead">
            <div class="gm-cw-crumb">
              <button type="button" class="gm-cw-origin gm-cw-origin-inline" data-src=${activeFile?.source || "local"} title="Dosyanın bulunduğu konum · kaynak değiştirmek için tıkla" onClick=${() => { setRailOpen(true); setRailTab("folders"); }}>
                <${Icon} n=${originIcon} s=${13}/>
                <span>${activeFile?.sourceLabel || "Yerel Depo"}</span>
              </button>
              <span class=${"gm-cw-ftype " + badge.cls} aria-hidden="true">${badge.txt}</span>
              <span class="gm-cw-path-parts" title=${`${activeFile?.sourceLabel || "Yerel"} › ${activeFile?.path || ""}`}>
                <span class="gm-cw-path-dir">${activeSource === "github" ? ghRepo : activeSource === "server" ? (servers.find((s) => s.id === selectedServerId)?.name || "Sunucu") : projectTitle}</span>
                ${pathSegments.map((seg, idx) => html`<span key=${idx} class="gm-cw-path-sep">›</span><span class=${idx === pathSegments.length - 1 ? "gm-cw-path-name" : "gm-cw-path-dir"}>${seg}</span>`)}
              </span>
              ${(diffData.add > 0 || diffData.del > 0) && html`<span class="gm-cw-stat" aria-label="Satır farkı">
                <span class="add">+${diffData.add}</span>
                <span class="del">-${diffData.del}</span>
              </span>`}
            </div>

            <div class="gm-cw-fileacts">
              ${!editing && !activeFile?.readOnly && activeFile?.virtualKind !== "img" && html`<button type="button" class="gm-cw-pill-btn" onClick=${startEdit}>
                <${Icon} n="edit" s=${13}/><span>Düzenle</span>
              </button>`}
              ${activeFile?.virtualKind !== "img" && html`<button type="button" class="gm-cw-pill-btn ai" title="Bu dosyayı yapay zekâ ile düzenle" onClick=${() => onAskAI?.(`${activeFile.path} (${activeFile.sourceLabel}) dosyasını incele ve geliştirmeme yardım et: `)}>
                <${Icon} n="sparkles" s=${13}/><span>AI</span>
              </button>`}
              <button type="button" class="gm-cw-ib" aria-label="Dosyayı kopyala" title="Kopyala" onClick=${() => copyText ? copyText(activeFile?.content || "", toast, `${activeFile?.name || "Kod"} kopyalandı`) : toast?.("Kopyalandı")}>
                <${Icon} n="copy" s=${15}/>
              </button>
              <button type="button" class="gm-cw-ib" aria-label="Dosyayı indir" title="İndir" onClick=${downloadActiveFile}>
                <${Icon} n="download" s=${15}/>
              </button>
            </div>
          </div>

          <!-- İçerik: Görsel önizleme / Canlı düzenleyici / Review Diff / Salt-okunur Kod -->
          ${activeFile?.virtualKind === "img" ? html`<div class="gm-cw-scroll">
            <div class="gm-cw-img-preview">
              <img src=${activeFile.imageUrl} alt=${activeFile.name}/>
              <div><b>${activeFile.path}</b><br/><small style=${{ color: "var(--spectrum-muted)" }}>${activeFile.sourceLabel}</small></div>
            </div>
          </div>` : editing ? html`<div class="gm-cw-editor-wrap">
            <textarea class="gm-cw-editor" aria-label=${`${activeFile.name} kaynak kodu`} spellcheck="false" value=${draftCode} onInput=${(e) => setDraftCode(e.target.value)}></textarea>
            <div class="gm-cw-editor-foot">
              <span>${activeFile.path} · ${draftCode.split("\n").length} satır · ${formatBytes(draftCode.length)}</span>
              <div style=${{ display: "flex", gap: "6px" }}>
                <button type="button" class="gm-cw-pill-btn" onClick=${() => setEditing(false)}>Vazgeç</button>
                <button type="button" class="gm-cw-pill-btn primary" disabled=${savingRemote} onClick=${applyEdit}>${savingRemote ? "Kaydediliyor…" : "Değişiklikleri Uygula"}</button>
              </div>
            </div>
          </div>` : mode === "review" ? html`<div class="gm-cw-scroll" tabindex="0" aria-label="Değişiklik inceleme görünümü">
            ${!activeFile?.content && !activeFile?.beforeContent ? html`<p class="gm-cw-empty-note" style=${{ padding: "24px" }}>Görüntülenecek dosya içeriği yok.</p>`
              : diffData.add === 0 && diffData.del === 0 ? html`<div style=${{ padding: "14px 16px", borderBottom: "1px solid var(--spectrum-line)", fontSize: "12.5px", color: "var(--spectrum-muted)" }}>
                Bu dosya (${activeFile.path}) karşılaştırılan sürümle aynı. Değişiklik yaptıkça satır farkları burada kırmızı/yeşil olarak görünür.
              </div>
              <div class="gm-cw-lines">${codeLines.slice(0, 400).map((line, idx) => html`<div key=${idx} class=${"gm-cw-line" + (searchHits.has(idx + 1) ? " hit" : "")}><span class="gm-cw-ln">${idx + 1}</span><span class="gm-cw-code">${line || " "}</span></div>`)}</div>`
              : diffBlocks.map((blk, bi) => blk.kind === "fold"
                ? html`<div key=${blk.key} class="gm-cw-fold">
                  <button type="button" class="gm-cw-fold-btn" onClick=${() => expandFold(blk.key, "top")}>+10 yukarı</button>
                  <button type="button" class="gm-cw-fold-btn" onClick=${() => expandFold(blk.key, "all")}>+${blk.remain} satır daha</button>
                  <button type="button" class="gm-cw-fold-btn" onClick=${() => expandFold(blk.key, "bot")}>+10 aşağı</button>
                </div>`
                : html`<div key=${bi} class="gm-cw-lines">${blk.items.map((r, ri) => html`<div key=${ri} class=${"gm-cw-line " + r.type + (r.newLn && searchHits.has(r.newLn) ? " hit" : "")}>
                  <span class="gm-cw-ln">${r.type === "del" ? r.oldLn : r.newLn}</span>
                  <span class="gm-cw-code">${(r.type === "add" ? "+ " : r.type === "del" ? "- " : "  ") + r.text}</span>
                </div>`)}</div>`)}
          </div>` : html`<div class="gm-cw-scroll" tabindex="0" aria-label="Kaynak kod görünümü">
            ${!activeFile?.content ? html`<p class="gm-cw-empty-note" style=${{ padding: "24px" }}>${activeSource === "github" ? "GitHub dosyası yükleniyor…" : "Dosya içeriği boş."}</p>`
              : html`<div class="gm-cw-lines">${codeLines.map((line, idx) => html`<div key=${idx} class=${"gm-cw-line" + (searchHits.has(idx + 1) ? " hit" : "")}>
                <span class="gm-cw-ln">${idx + 1}</span>
                <span class="gm-cw-code">${line || " "}</span>
              </div>`)}</div>`}
          </div>`}
        </div>

        <!-- Sağ Şerit: Değişiklikler & Klasörler/Kaynaklar (IMG_1298 referansı + Çoklu Kaynak) -->
        ${railOpen && html`<aside class="gm-cw-rail" aria-label="Dosya ağacı ve değişiklikler">
          <div class="gm-cw-rail-tabs" role="tablist" aria-label="Sağ şerit görünümleri">
            <button type="button" role="tab" aria-selected=${railTab === "changes"} class=${railTab === "changes" ? "on" : ""} onClick=${() => setRailTab("changes")}>
              <${Icon} n="studioDiff" s=${14}/><span>Değişiklikler</span>
            </button>
            <button type="button" role="tab" aria-selected=${railTab === "folders"} class=${railTab === "folders" ? "on" : ""} onClick=${() => setRailTab("folders")}>
              <${Icon} n="folder" s=${14}/><span>Klasörler</span>
            </button>
          </div>

          <div class="gm-cw-rail-body">
            ${railTab === "changes" ? html`
              <div>
                <div class="gm-cw-sec-h"><span>Hazırlananlar</span><small>${stagedList.length}</small></div>
                ${stagedList.length === 0 ? html`<p class="gm-cw-empty-note">Henüz hazırlanan dosya yok</p>` : stagedList.map((f) => {
                  const b = fileBadge(f.path);
                  return html`<div key=${"s:" + f.path} class=${"gm-cw-chg" + (activePath === f.path ? " on" : "")}>
                    <button type="button" class="gm-cw-chg-main" onClick=${() => f.isServer ? openServerFile(f.path) : openWorkspaceFile(f.path, "review")}>
                      <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                      <span class="gm-cw-chg-txt"><b>${f.name}</b><small>${f.dir} · ${f.sourceLabel}</small></span>
                    </button>
                    <span class="gm-cw-chg-acts">
                      <button type="button" class="gm-cw-mini-b" aria-label="Hazırlamadan çıkar" title="Çıkar" onClick=${() => toggleStage(f.path)}><${Icon} n="minus" s=${13}/></button>
                      <span class=${f.status === "A" ? "gm-cw-badge-a" : "gm-cw-badge-m"}>${f.status || "M"}</span>
                    </span>
                  </div>`;
                })}
              </div>

              <div>
                <div class="gm-cw-sec-h"><span>Değişiklikler</span><small>${unstagedList.length}</small></div>
                ${unstagedList.length === 0 ? html`<p class="gm-cw-empty-note">Çalışma alanında kaydedilmemiş fark yok.</p>` : unstagedList.map((f) => {
                  const b = fileBadge(f.path);
                  return html`<div key=${"u:" + f.path} class=${"gm-cw-chg" + (activePath === f.path ? " on" : "")}>
                    <button type="button" class="gm-cw-chg-main" onClick=${() => f.isServer ? openServerFile(f.path) : openWorkspaceFile(f.path, "review")}>
                      <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                      <span class="gm-cw-chg-txt"><b>${f.name}</b><small>${f.dir} · ${f.sourceLabel}</small></span>
                    </button>
                    <span class="gm-cw-chg-acts">
                      <button type="button" class="gm-cw-mini-b" aria-label="Değişikliği hazırla" title="Hazırla (+)" onClick=${() => toggleStage(f.path)}><${Icon} n="plus" s=${13}/></button>
                      ${!f.isServer && previousSource && onRevertHtml && html`<button type="button" class="gm-cw-mini-b" aria-label="Önceki sürüme geri al" title="Geri al" onClick=${() => onRevertHtml()}><${Icon} n="undo" s=${13}/></button>`}
                      <span class=${f.status === "A" ? "gm-cw-badge-a" : "gm-cw-badge-m"}>${f.status || "M"}</span>
                    </span>
                  </div>`;
                })}
              </div>
            ` : html`
              <!-- 1. Çalışma Alanı (Yerel / Bulut) -->
              <div class="gm-cw-tree-group">
                <button type="button" class="gm-cw-tree-head" aria-expanded=${openGroups.local} onClick=${() => setOpenGroups((g) => ({ ...g, local: !g.local }))}>
                  <span class="gm-cw-tree-head-l">
                    <${Icon} n=${openGroups.local ? "chevDown" : "chevRight"} s=${13}/>
                    <${Icon} n=${appId ? "cloud" : "folder"} s=${14}/>
                    <span>${appId ? "Çalışma Alanı (Bulut)" : "Çalışma Alanı (Yerel)"}</span>
                  </span>
                  <span class="gm-cw-badge-s">${workspaceFiles.length}</span>
                </button>
                ${openGroups.local && html`<div class="gm-cw-tree-list">
                  ${["/", "styles", "scripts", "assets"].map((dir) => {
                    const list = workspaceFiles.filter((f) => f.dir === dir);
                    if (!list.length) return null;
                    if (dir === "/") {
                      return list.map((f) => {
                        const b = fileBadge(f.path);
                        return html`<button key=${f.path} type="button" class=${"gm-cw-fitem" + (activeSource === "workspace" && activePath === f.path ? " on" : "")} onClick=${() => openWorkspaceFile(f.path)}>
                          <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                          <span class="fname">${f.name}</span>
                          <span class="fsize">${formatBytes(f.size)}</span>
                          ${f.status && html`<span class=${f.status === "A" ? "gm-cw-badge-a" : "gm-cw-badge-m"}>${f.status}</span>`}
                        </button>`;
                      });
                    }
                    const isOpen = !!openDirs[dir];
                    return html`<div key=${dir}>
                      <button type="button" class="gm-cw-dir" aria-expanded=${isOpen} onClick=${() => setOpenDirs((d) => ({ ...d, [dir]: !d[dir] }))}>
                        <${Icon} n=${isOpen ? "chevDown" : "chevRight"} s=${12}/>
                        <${Icon} n="folder" s=${14}/>
                        <span>${dir}/</span>
                        <span class="gm-cw-badge-s" style=${{ marginLeft: "auto" }}>${list.length}</span>
                      </button>
                      ${isOpen && html`<div style=${{ paddingLeft: "14px" }}>${list.map((f) => {
                        const b = fileBadge(f.path);
                        return html`<button key=${f.path} type="button" class=${"gm-cw-fitem" + (activeSource === "workspace" && activePath === f.path ? " on" : "")} onClick=${() => openWorkspaceFile(f.path)}>
                          <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                          <span class="fname">${f.name}</span>
                          ${f.status && html`<span class=${f.status === "A" ? "gm-cw-badge-a" : "gm-cw-badge-m"}>${f.status}</span>`}
                        </button>`;
                      })}</div>`}
                    </div>`;
                  })}
                </div>`}
              </div>

              <!-- 2. GitHub Deposu -->
              <div class="gm-cw-tree-group">
                <button type="button" class="gm-cw-tree-head" aria-expanded=${openGroups.github} onClick=${() => setOpenGroups((g) => ({ ...g, github: !g.github }))}>
                  <span class="gm-cw-tree-head-l">
                    <${Icon} n=${openGroups.github ? "chevDown" : "chevRight"} s=${13}/>
                    <${Icon} n="github" s=${14}/>
                    <span>GitHub Deposu</span>
                  </span>
                  <span class="gm-cw-badge-s">${auth?.user?.github ? "@" + auth.user.github : "Bağlı değil"}</span>
                </button>
                ${openGroups.github && html`<div class="gm-cw-tree-list">
                  ${!auth?.user ? html`<p class="gm-cw-empty-note">GitHub depolarını görmek için giriş yap.</p>`
                    : !auth.user.github ? html`<p class="gm-cw-empty-note">GitHub hesabın bağlı değil.</p>
                      <button type="button" class="gm-cw-pill-btn" style=${{ margin: "4px 6px" }} onClick=${() => onOpenCommit?.("github")}><${Icon} n="github" s=${13}/>GitHub Bağla</button>`
                    : html`
                      ${ghRepos.length > 0 && html`<select class="gm-cw-src-select" aria-label="GitHub deposu seç" value=${ghRepo} onChange=${(e) => {
                        const next = e.target.value;
                        const found = ghRepos.find((r) => r.full_name === next);
                        setGhRepo(next);
                        setGhBranch(found?.default_branch || "main");
                      }}>${ghRepos.map((r) => html`<option key=${r.full_name} value=${r.full_name}>${r.full_name}</option>`)}</select>`}
                      ${ghBusy ? html`<p class="gm-cw-empty-note">Depo dosyaları yükleniyor…</p>`
                        : ghItems.filter((x) => x.kind === "file").slice(0, 80).map((item) => {
                          const b = fileBadge(item.path);
                          return html`<button key=${item.path} type="button" class=${"gm-cw-fitem" + (activeSource === "github" && activePath === item.path ? " on" : "")} title=${item.path} onClick=${() => openGithubFile(item.path)}>
                            <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                            <span class="fname">${item.path}</span>
                          </button>`;
                        })}
                    `}
                </div>`}
              </div>

              <!-- 3. Hostinger & Özel Sunucu Dosyaları -->
              <div class="gm-cw-tree-group">
                <button type="button" class="gm-cw-tree-head" aria-expanded=${openGroups.server} onClick=${() => setOpenGroups((g) => ({ ...g, server: !g.server }))}>
                  <span class="gm-cw-tree-head-l">
                    <${Icon} n=${openGroups.server ? "chevDown" : "chevRight"} s=${13}/>
                    <${Icon} n="server" s=${14}/>
                    <span>Hostinger / Sunucu</span>
                  </span>
                  <span class="gm-cw-badge-s">${servers.length ? `${servers.length} sunucu` : "Kur"}</span>
                </button>
                ${openGroups.server && html`<div class="gm-cw-tree-list">
                  ${!auth?.user ? html`<p class="gm-cw-empty-note">Sunucu dosyalarını yönetmek için giriş yap.</p>`
                    : servers.length === 0 ? html`<p class="gm-cw-empty-note">Henüz bağlı sunucu yok. Hostinger veya özel sunucunu ekleyebilirsin.</p>
                      <button type="button" class="gm-cw-pill-btn" style=${{ margin: "4px 6px" }} onClick=${() => onOpenServer?.("connect")}><${Icon} n="server" s=${13}/>Sunucu & Mail Bağla</button>`
                    : html`
                      <select class="gm-cw-src-select" aria-label="Sunucu seç" value=${selectedServerId} onChange=${(e) => setSelectedServerId(e.target.value)}>
                        ${servers.map((s) => html`<option key=${s.id} value=${s.id}>${s.name} (${s.domain || s.host || s.provider})</option>`)}
                      </select>
                      ${serverBusy ? html`<p class="gm-cw-empty-note">Sunucu dosyaları okunuyor…</p>`
                        : serverFiles.length === 0 ? html`<p class="gm-cw-empty-note">Bu sunucu klasöründe henüz dosya yok.</p>`
                        : serverFiles.map((sf) => {
                          if (sf.kind === "dir") return html`<div key=${sf.path} class="gm-cw-dir" style=${{ cursor: "default", opacity: 0.8 }}><${Icon} n="folder" s=${13}/><span>${sf.path}</span></div>`;
                          const b = fileBadge(sf.path);
                          return html`<button key=${sf.path} type="button" class=${"gm-cw-fitem" + (activeSource === "server" && activePath === sf.path ? " on" : "")} title=${sf.path} onClick=${() => openServerFile(sf.path)}>
                            <span class=${"gm-cw-ftype " + b.cls}>${b.txt}</span>
                            <span class="fname">${sf.path}</span>
                          </button>`;
                        })}
                      <button type="button" class="gm-cw-pill-btn" style=${{ margin: "6px" }} onClick=${() => onOpenServer?.("files")}>
                        <${Icon} n="sliders" s=${13}/><span>Sunucu & Mail Yönetimi</span>
                      </button>
                    `}
                </div>`}
              </div>
            `}
          </div>
        </aside>`}
      </div>
    </div>`;
  }

  return { CodeWorkspace };
};
