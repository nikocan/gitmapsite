(function (global) {
  "use strict";

  const GH_ID_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
  const APP_ID_RE = /^app:[A-Za-z0-9_-]{3,128}$/;
  const IMG_DATA_RE = /^data:image\/(png|jpeg|webp|gif);base64,/i;
  const ENGINE_LABEL = "Otomatik eşleştirme";

  const STOP_WORDS = new Set([
    "icin", "veya", "olan", "gibi", "daha", "yeni", "ekle", "duzelt", "duzenle", "degistir",
    "yap", "olustur", "tasarla", "gelistir", "sayfa", "ekran", "bolum", "kismi", "tasarim",
    "tasarimi", "buton", "dugme", "kart", "karti", "renk", "yazi", "baslik", "menu", "alan",
    "iyi", "degil", "ayrim", "yok", "bu", "su", "bir", "ile", "depo", "repo", "proje", "github"
  ]);

  function foldTr(str) {
    return String(str || "")
      .replace(/İ/g, "i")
      .replace(/I/g, "i")
      .replace(/ı/g, "i")
      .replace(/Ğ/g, "g")
      .replace(/ğ/g, "g")
      .replace(/Ü/g, "u")
      .replace(/ü/g, "u")
      .replace(/Ş/g, "s")
      .replace(/ş/g, "s")
      .replace(/Ö/g, "o")
      .replace(/ö/g, "o")
      .replace(/Ç/g, "c")
      .replace(/ç/g, "c")
      .toLowerCase();
  }

  function clip(value, max) {
    const s = String(value || "").replace(/\s+/g, " ").trim();
    return s.length > max ? s.slice(0, max - 1) + "…" : s;
  }

  function normalizeRepoId(raw) {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (APP_ID_RE.test(s)) return s;
    const ghUrl = s.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?(?:[/?#].*)?$/i);
    if (ghUrl && GH_ID_RE.test(ghUrl[1])) {
      const parts = ghUrl[1].split("/");
      if (parts[0] !== "." && parts[0] !== ".." && parts[1] !== "." && parts[1] !== "..") {
        return parts[0] + "/" + parts[1];
      }
    }
    const clean = s.replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "");
    if (GH_ID_RE.test(clean)) {
      const parts = clean.split("/");
      if (parts[0] !== "." && parts[0] !== ".." && parts[1] !== "." && parts[1] !== "..") {
        return parts[0] + "/" + parts[1];
      }
    }
    return "";
  }

  function normalizeRepoEntry(raw) {
    if (!raw) return null;
    if (typeof raw === "string") {
      const repo = normalizeRepoId(raw);
      if (!repo) return null;
      const isApp = APP_ID_RE.test(repo);
      return {
        repo,
        kind: isApp ? "gitmapp" : "github",
        branch: "main",
        defaultBranch: "main",
        title: isApp ? repo.slice(4) : (repo.split("/")[1] || repo),
        description: "",
        private: false,
        appId: isApp ? repo.slice(4) : null,
        isActive: false,
        fingerprint: {}
      };
    }
    if (typeof raw !== "object") return null;
    const fallbackApp = raw.appId && !raw.repo && !raw.full_name ? "app:" + String(raw.appId).trim() : "";
    const repo = normalizeRepoId(raw.repo || raw.full_name || raw.id || fallbackApp);
    if (!repo) return null;
    const isApp = APP_ID_RE.test(repo);
    const kind = raw.kind === "gitmapp" || isApp ? "gitmapp" : "github";
    const defaultBranch = clip(raw.defaultBranch || raw.default_branch || raw.branch || "main", 80) || "main";
    const branch = clip(raw.branch || defaultBranch || "main", 80) || "main";
    const title = clip(raw.title || raw.name || (isApp ? "Gitmapp Projesi" : (repo.split("/")[1] || repo)), 100);
    const description = clip(raw.description || "", 240);
    const fp = raw.fingerprint && typeof raw.fingerprint === "object" ? raw.fingerprint : {};
    return {
      repo,
      kind,
      branch,
      defaultBranch,
      title,
      description,
      private: Boolean(raw.private),
      appId: raw.appId || (isApp ? repo.slice(4) : null),
      isActive: Boolean(raw.isActive || raw.active),
      fingerprint: fp
    };
  }

  function dedupeRepos(list, preferredActive = "") {
    const arr = Array.isArray(list) ? list : [];
    const byKey = new Map();
    const order = [];
    for (const item of arr) {
      const n = normalizeRepoEntry(item);
      if (!n) continue;
      const key = n.repo.toLowerCase();
      if (!byKey.has(key)) {
        byKey.set(key, n);
        order.push(key);
      } else {
        const prev = byKey.get(key);
        byKey.set(key, {
          ...prev,
          ...n,
          title: n.title || prev.title,
          description: n.description || prev.description,
          appId: n.appId || prev.appId || null,
          fingerprint: Object.keys(n.fingerprint || {}).length ? n.fingerprint : (prev.fingerprint || {}),
          isActive: prev.isActive || n.isActive
        });
      }
    }
    const items = order.map((k) => byKey.get(k));
    if (!items.length) return [];
    const cleanPreferred = normalizeRepoId(preferredActive).toLowerCase();
    let activeKey = "";
    if (cleanPreferred && byKey.has(cleanPreferred)) activeKey = cleanPreferred;
    else {
      const cur = items.find((r) => r.isActive);
      activeKey = cur ? cur.repo.toLowerCase() : items[0].repo.toLowerCase();
    }
    return items.map((r) => ({ ...r, isActive: r.repo.toLowerCase() === activeKey }));
  }

  function displayRepoText(entry, compact) {
    if (!entry) return "";
    if (entry.kind === "gitmapp") return entry.title || entry.repo.replace(/^app:/, "");
    if (compact) return entry.repo.split("/")[1] || entry.repo;
    return entry.repo;
  }

  function formatTopBarSummary(repos, activeRepo = "", opts = {}) {
    const list = dedupeRepos(repos, activeRepo);
    const active = list.find((r) => r.isActive) || list[0] || null;
    if (!list.length) {
      return {
        joined: "Depo seç",
        shortLabel: "Depo seç",
        overflowCount: 0,
        activeRepo: "",
        activeBranch: "",
        count: 0,
        displayNames: [],
        tooltip: opts.connected ? "Çalışılacak GitHub deposu veya projeleri seç" : "GitHub deposu veya proje ekle"
      };
    }
    // Aktif depo ilk sırada görünsün, ardından seçili ikinci depo yer alsın (ref: IMG_1883.jpeg)
    const ordered = active ? [active, ...list.filter((r) => r.repo !== active.repo)] : list;
    const head = ordered.slice(0, 2);
    const overflowCount = Math.max(0, ordered.length - head.length);
    const fullNames = head.map((r) => displayRepoText(r, false));
    const compactNames = head.map((r) => displayRepoText(r, true));
    const joined = fullNames.join("+");
    const shortLabel = compactNames.join("+");
    const tooltip = ordered
      .map((r, i) => (i === 0 ? "★ " : "") + r.repo + (r.branch ? " (" + r.branch + ")" : ""))
      .join("\n");
    return {
      joined,
      shortLabel,
      overflowCount,
      activeRepo: active ? active.repo : "",
      activeBranch: active ? active.branch : "",
      count: ordered.length,
      displayNames: fullNames,
      tooltip
    };
  }

  function extractPastedImages(clipboardData) {
    if (!clipboardData) return [];
    const seen = new Set();
    const out = [];
    const pushFile = (f) => {
      if (!f || typeof f !== "object") return;
      const mime = String(f.type || "").toLowerCase();
      const name = String(f.name || "");
      const isImg = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif)$/i.test(name);
      if (!isImg) return;
      const sig = [name, Number(f.size) || 0, mime].join("|");
      if (seen.has(sig)) return;
      seen.add(sig);
      out.push(f);
    };
    const fileList = clipboardData.files ? Array.from(clipboardData.files) : [];
    for (const f of fileList) pushFile(f);
    const items = clipboardData.items ? Array.from(clipboardData.items) : [];
    for (const it of items) {
      if (it && it.kind === "file" && typeof it.getAsFile === "function") {
        pushFile(it.getAsFile());
      }
    }
    return out;
  }

  function readBlobAsDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Görsel okunamadı"));
      reader.readAsDataURL(blob);
    });
  }

  async function fileToCompactDataUrl(file, maxDim = 1280, quality = 0.82) {
    if (!file) return "";
    const rawUrl = await readBlobAsDataUrl(file);
    if (!rawUrl) return "";
    if (typeof document === "undefined" || typeof Image === "undefined") {
      return rawUrl.length <= 650000 ? rawUrl : rawUrl.slice(0, 650000);
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const srcW = img.naturalWidth || img.width || 800;
          const srcH = img.naturalHeight || img.height || 600;
          const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
          const w = Math.max(1, Math.round(srcW * scale));
          const h = Math.max(1, Math.round(srcH * scale));
          if (scale === 1 && rawUrl.length <= 420000 && IMG_DATA_RE.test(rawUrl)) {
            resolve(rawUrl);
            return;
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) { resolve(rawUrl); return; }
          ctx.drawImage(img, 0, 0, w, h);
          let out = canvas.toDataURL("image/jpeg", quality);
          let q = quality;
          while (out.length > 620000 && q > 0.42) {
            q -= 0.12;
            out = canvas.toDataURL("image/jpeg", q);
          }
          resolve(out);
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  }

  function tokenize(text) {
    const raw = foldTr(text)
      .split(/[^a-z0-9._-]+/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && !STOP_WORDS.has(s));
    return Array.from(new Set(raw));
  }

  function localMatchRepos(text, repos, activeRepo = "") {
    const list = dedupeRepos(repos, activeRepo);
    if (!list.length) {
      return {
        ok: true,
        detectedRepo: null,
        branch: "",
        activeRepo: "",
        selectedRepos: [],
        confidence: 0,
        method: "local",
        engine: ENGINE_LABEL,
        badge: "Depo seçili değil",
        reason: "Seçili depo yok.",
        visualSummary: "",
        evidence: [],
        candidates: [],
        ambiguous: false,
        switched: false
      };
    }
    const q = foldTr(text);
    const tokens = tokenize(text);
    const scored = list.map((entry) => {
      const repoLow = foldTr(entry.repo);
      const slug = foldTr(entry.repo.split("/")[1] || entry.repo);
      const title = foldTr(entry.title || "");
      const desc = foldTr(entry.description || "");
      const fp = entry.fingerprint || {};
      const fpTokens = new Set([
        ...tokenize(repoLow),
        ...tokenize(title),
        ...tokenize(desc),
        ...(Array.isArray(fp.keywords) ? fp.keywords.map(foldTr) : []),
        ...(Array.isArray(fp.routes) ? fp.routes.map(foldTr) : []),
        ...(Array.isArray(fp.brands) ? fp.brands.map(foldTr) : []),
        ...(Array.isArray(fp.files) ? fp.files.flatMap((f) => tokenize(f)) : [])
      ]);
      // Bilinen eczacılık / Gitmapp / sipariş alan ipuçları
      if (/ecza|ilac|otc|depo|b2b|eczane/.test(repoLow + " " + title)) {
        ["eczane", "ecza", "ilac", "sepet", "kargo", "siparis", "stok", "fatura", "tedarikci", "vitrin", "oti", "urun"].forEach((w) => fpTokens.add(w));
      }
      if (/gitmap/.test(repoLow + " " + title)) {
        ["gitmapp", "studyo", "kod", "ajani", "orkestra", "onizleme", "depo", "dal", "sohbet"].forEach((w) => fpTokens.add(w));
      }
      if (/order|crm|flow/.test(repoLow + " " + title)) {
        ["crm", "musteri", "siparis", "kasa", "cari", "kargo", "whatsapp", "trendyol"].forEach((w) => fpTokens.add(w));
      }

      let score = 0;
      const evidence = [];
      if (q && q.includes(repoLow)) {
        score += 0.92;
        evidence.push("İstekte tam depo adı geçti: " + entry.repo);
      } else if (slug && slug.length >= 3 && new RegExp("\\b" + slug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b").test(q)) {
        score += 0.84;
        evidence.push("Depo adı geçti: " + slug);
      } else if (title && title.length >= 3 && q.includes(title)) {
        score += 0.78;
        evidence.push("Proje başlığı eşleşti: " + entry.title);
      }
      let kwHits = 0;
      for (const tok of tokens) {
        if (fpTokens.has(tok)) {
          kwHits++;
          score += 0.14;
          if (evidence.length < 3) evidence.push("İpucu: " + tok);
        }
      }
      if (entry.isActive && kwHits === 0 && score === 0) score += 0.18;
      return {
        repo: entry.repo,
        branch: entry.branch || "main",
        score: Math.min(0.99, Number(score.toFixed(2))),
        evidence
      };
    }).sort((a, b) => b.score - a.score);

    const best = scored[0];
    const second = scored[1];
    const hasSignal = best && (best.score >= 0.35 && (!second || best.score - second.score >= 0.12));
    const current = list.find((r) => r.isActive) || list[0];
    const detected = hasSignal ? best : { repo: current.repo, branch: current.branch || "main", score: 0.45, evidence: [] };
    const switched = Boolean(detected.repo && detected.repo !== current.repo && hasSignal);
    return {
      ok: true,
      detectedRepo: detected.repo,
      branch: detected.branch || "main",
      activeRepo: switched ? detected.repo : current.repo,
      selectedRepos: list.map((r) => r.repo),
      confidence: detected.score,
      method: "local",
      engine: ENGINE_LABEL,
      badge: "Otomatik proje yönlendirme",
      reason: hasSignal && detected.evidence.length
        ? detected.evidence[0]
        : ("Aktif seçili depo korundu: " + current.repo),
      visualSummary: "",
      evidence: detected.evidence || [],
      candidates: scored.slice(0, 4),
      ambiguous: !hasSignal && list.length > 1,
      switched
    };
  }

  function safeStorageGet(key) {
    try {
      if (typeof localStorage === "undefined") return null;
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(key, JSON.stringify(val));
    } catch { }
  }

  function createStore() {
    let state = {
      uid: "guest",
      repos: [],
      activeRepo: "",
      autoDetect: true,
      routing: null,
      analyzing: false,
      lastError: ""
    };
    const listeners = new Set();
    let hydrateEpoch = 0;
    let routeEpoch = 0;

    function storageKey(uid) {
      return "gmMultiRepos:" + (uid || "guest");
    }

    function persist() {
      safeStorageSet(storageKey(state.uid), {
        repos: state.repos,
        activeRepo: state.activeRepo,
        autoDetect: state.autoDetect
      });
    }

    function notify(eventName, detail) {
      const snap = { ...state };
      listeners.forEach((fn) => {
        try { fn(snap); } catch { }
      });
      if (typeof global.dispatchEvent === "function" && typeof CustomEvent !== "undefined") {
        try {
          global.dispatchEvent(new CustomEvent("gm:multi-repo", { detail: snap }));
          if (eventName) global.dispatchEvent(new CustomEvent(eventName, { detail: detail || snap }));
        } catch { }
      }
    }

    function setState(patch, eventName, detail) {
      state = { ...state, ...patch };
      persist();
      notify(eventName, detail);
      return state;
    }

    async function hydrate({ api, user, fallbackRepo = "", fallbackBranch = "main", myApps = [] } = {}) {
      const uid = user?.id || "guest";
      const epoch = ++hydrateEpoch;
      const cached = safeStorageGet(storageKey(uid));
      const appMap = new Map((Array.isArray(myApps) ? myApps : []).filter((a) => a?.repo).map((a) => [normalizeRepoId(a.repo).toLowerCase(), a]));

      let nextRepos = Array.isArray(cached?.repos) ? cached.repos : [];
      let nextActive = cached?.activeRepo || "";
      const nextAuto = cached?.autoDetect !== undefined ? Boolean(cached.autoDetect) : state.autoDetect;

      if (fallbackRepo && normalizeRepoId(fallbackRepo) && !nextRepos.some((r) => normalizeRepoId(r?.repo).toLowerCase() === normalizeRepoId(fallbackRepo).toLowerCase())) {
        nextRepos = [{ repo: fallbackRepo, branch: fallbackBranch || "main", defaultBranch: fallbackBranch || "main", isActive: !nextActive }, ...nextRepos];
        if (!nextActive) nextActive = normalizeRepoId(fallbackRepo);
      }

      nextRepos = dedupeRepos(nextRepos, nextActive).map((r) => {
        const linked = appMap.get(r.repo.toLowerCase());
        return linked ? { ...r, appId: r.appId || linked.id, title: r.title || linked.title } : r;
      });
      const resolvedActive = nextRepos.find((r) => r.isActive)?.repo || nextRepos[0]?.repo || "";
      setState({ uid, repos: nextRepos, activeRepo: resolvedActive, autoDetect: nextAuto });

      if (user?.id && typeof api === "function") {
        try {
          const data = await api("GET", "/api/me/workspace/repos");
          if (epoch !== hydrateEpoch) return state;
          const serverList = Array.isArray(data?.repos) ? data.repos : [];
          if (serverList.length) {
            const merged = dedupeRepos([...serverList, ...state.repos], data?.activeRepo || state.activeRepo);
            const active = merged.find((r) => r.isActive)?.repo || merged[0]?.repo || "";
            setState({ repos: merged, activeRepo: active });
          } else if (state.repos.length) {
            await api("PUT", "/api/me/workspace/repos", { repos: state.repos, activeRepo: state.activeRepo }).catch(() => null);
          }
        } catch { }
      }
      return state;
    }

    async function toggleRepo(entry, { api, user, setActive = false } = {}) {
      const normalized = normalizeRepoEntry(entry);
      if (!normalized) return state;
      const key = normalized.repo.toLowerCase();
      const exists = state.repos.some((r) => r.repo.toLowerCase() === key);
      let nextList;
      let nextActive = state.activeRepo;
      if (exists && !setActive) {
        nextList = state.repos.filter((r) => r.repo.toLowerCase() !== key);
        if (nextActive.toLowerCase() === key) {
          nextActive = nextList[0]?.repo || "";
        }
      } else {
        const without = state.repos.filter((r) => r.repo.toLowerCase() !== key);
        const makeActive = setActive || !nextActive;
        nextList = [...without, { ...normalized, isActive: makeActive }];
        if (makeActive) nextActive = normalized.repo;
      }
      nextList = dedupeRepos(nextList, nextActive);
      const finalActive = nextList.find((r) => r.isActive)?.repo || "";
      setState({ repos: nextList, activeRepo: finalActive });
      if (user?.id && typeof api === "function") {
        try {
          await api("PUT", "/api/me/workspace/repos", { repos: nextList, activeRepo: finalActive });
        } catch { }
      }
      return state;
    }

    async function addManualRepo(rawInput, { branch = "main", api, user, setActive = true } = {}) {
      const repoId = normalizeRepoId(rawInput);
      if (!repoId) {
        setState({ lastError: "Geçerli bir GitHub depo adı gir (ör. sahip/depo)." });
        return null;
      }
      const entry = normalizeRepoEntry({ repo: repoId, branch: branch || "main", defaultBranch: branch || "main", isActive: setActive });
      const nextList = dedupeRepos([...state.repos, entry], setActive ? entry.repo : state.activeRepo);
      const finalActive = nextList.find((r) => r.isActive)?.repo || entry.repo;
      setState({ repos: nextList, activeRepo: finalActive, lastError: "" });
      if (user?.id && typeof api === "function") {
        try {
          await api("POST", "/api/me/workspace/repos", { repos: [entry], setActive });
        } catch { }
      }
      return entry;
    }

    async function setActiveRepo(repoInput, { branch = "", api, user, entry = null } = {}) {
      const repoId = normalizeRepoId(repoInput) || (entry ? normalizeRepoId(entry.repo || entry.full_name) : "");
      if (!repoId) return state;
      const key = repoId.toLowerCase();
      const existing = state.repos.find((r) => r.repo.toLowerCase() === key);
      const nextEntry = existing
        ? { ...existing, ...(branch ? { branch } : {}) }
        : normalizeRepoEntry(entry || { repo: repoId, branch: branch || "main" });
      const merged = existing
        ? state.repos.map((r) => (r.repo.toLowerCase() === key ? nextEntry : r))
        : [...state.repos, nextEntry];
      const nextList = dedupeRepos(merged, repoId);
      setState({ repos: nextList, activeRepo: repoId, lastError: "" });
      if (user?.id && typeof api === "function") {
        try {
          await api("POST", "/api/me/workspace/repos/active", {
            repo: repoId,
            branch: branch || nextEntry?.branch || "main",
            title: nextEntry?.title || "",
            description: nextEntry?.description || ""
          });
        } catch { }
      }
      return state;
    }

    function setAutoDetect(enabled) {
      setState({ autoDetect: Boolean(enabled) });
      return state;
    }

    function syncFromWorkspace({ repo = "", branch = "", title = "", appId = null } = {}) {
      const repoId = normalizeRepoId(repo || (appId ? "app:" + appId : ""));
      if (!repoId) return state;
      const key = repoId.toLowerCase();
      const existing = state.repos.find((r) => r.repo.toLowerCase() === key);
      if (existing && state.activeRepo.toLowerCase() === key && (!branch || existing.branch === branch)) {
        return state;
      }
      const nextEntry = existing
        ? { ...existing, branch: branch || existing.branch, title: title || existing.title, appId: appId || existing.appId }
        : normalizeRepoEntry({ repo: repoId, branch: branch || "main", title, appId });
      const merged = existing
        ? state.repos.map((r) => (r.repo.toLowerCase() === key ? nextEntry : r))
        : [...state.repos, nextEntry];
      const nextList = dedupeRepos(merged, repoId);
      return setState({ repos: nextList, activeRepo: repoId });
    }

    async function analyzeAndRoute({ text = "", images = [], channel = "text", api = null, user = null, autoSwitch = true } = {}) {
      const validImages = (Array.isArray(images) ? images : [])
        .map((im) => (typeof im === "string" ? im : im?.data || im?.url))
        .filter((d) => typeof d === "string" && IMG_DATA_RE.test(d))
        .slice(0, 4);

      if (!state.repos.length) return null;
      const hasMulti = state.repos.length >= 2;
      const explicitMention = Boolean(text && /(?:github\.com\/|[a-z0-9_.-]+\/[a-z0-9_.-]+)/i.test(text));
      if (!state.autoDetect || (!validImages.length && !hasMulti && !explicitMention)) {
        return state.routing;
      }

      const epoch = ++routeEpoch;
      setState({ analyzing: true, lastError: "" });
      let result = null;
      try {
        if (user?.id && typeof api === "function" && (typeof navigator === "undefined" || navigator.onLine !== false)) {
          let timerId = null;
          const timeoutPromise = new Promise((_, reject) => {
            timerId = setTimeout(() => reject(new Error("route_timeout")), 6000);
          });
          try {
            result = await Promise.race([
              api("POST", "/api/ai/workspace/resolve-repo", {
                text: String(text || "").slice(0, 2000),
                images: validImages,
                channel,
                repos: state.repos,
                activeRepo: state.activeRepo,
                autoSwitch
              }),
              timeoutPromise
            ]);
          } finally {
            if (timerId) clearTimeout(timerId);
          }
        } else {
          result = localMatchRepos(text, state.repos, state.activeRepo);
        }
      } catch {
        result = localMatchRepos(text, state.repos, state.activeRepo);
      }

      if (epoch !== routeEpoch) return result;
      const routing = result && result.detectedRepo
        ? { ...result, engine: result.engine || ENGINE_LABEL, at: Date.now() }
        : state.routing;

      let nextRepos = state.repos;
      let nextActive = state.activeRepo;
      let switched = false;
      if (routing?.detectedRepo && autoSwitch !== false && Number(routing.confidence || 0) >= 0.55) {
        const prevKey = String(state.activeRepo || "").toLowerCase();
        const detKey = String(routing.detectedRepo).toLowerCase();
        if (nextRepos.some((r) => r.repo.toLowerCase() === detKey)) {
          nextActive = nextRepos.find((r) => r.repo.toLowerCase() === detKey).repo;
          nextRepos = dedupeRepos(nextRepos, nextActive);
          switched = prevKey !== detKey;
        }
      }
      setState({
        analyzing: false,
        routing,
        repos: nextRepos,
        activeRepo: nextActive
      }, switched ? "gm:repo-auto-switched" : "", switched ? {
        repo: nextActive,
        branch: routing?.branch || nextRepos.find((r) => r.repo === nextActive)?.branch || "main",
        routing
      } : undefined);
      return routing;
    }

    return {
      getState: () => ({ ...state }),
      subscribe(fn) {
        if (typeof fn !== "function") return () => {};
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      hydrate,
      toggleRepo,
      addManualRepo,
      setActiveRepo,
      setAutoDetect,
      syncFromWorkspace,
      analyzeAndRoute
    };
  }

  function methodBadgeLabel(method) {
    if (method === "gemini-vision") return "Görsel analiz";
    if (method === "gemini-voice" || method === "voice") return "Sesli bağlam";
    if (method === "gemini-text") return "Metin analizi";
    if (method === "heuristic" || method === "local") return "Hızlı eşleşme";
    return "Bağlam";
  }

  function components(React, html, Icon) {
    const { useState, useEffect, useRef, useMemo } = React;

    function RepoRoutingPill({
      routing = null,
      analyzing = false,
      repos = [],
      activeRepo = "",
      onSwitchRepo = null,
      compact = false
    }) {
      const [menuOpen, setMenuOpen] = useState(false);
      const wrapRef = useRef(null);

      useEffect(() => {
        if (!menuOpen) return;
        const onDocClick = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false);
        };
        const onKey = (e) => { if (e.key === "Escape") setMenuOpen(false); };
        document.addEventListener("mousedown", onDocClick);
        document.addEventListener("keydown", onKey);
        return () => {
          document.removeEventListener("mousedown", onDocClick);
          document.removeEventListener("keydown", onKey);
        };
      }, [menuOpen]);

      if (!analyzing && !routing?.detectedRepo) return null;

      const repoLabel = routing?.detectedRepo || activeRepo || repos[0]?.repo || "";
      const confPct = routing?.confidence ? "%" + Math.round(Number(routing.confidence) * 100) : "";
      const canSwitch = typeof onSwitchRepo === "function" && Array.isArray(repos) && repos.length > 1;
      const pub = typeof window !== "undefined" && typeof window.gmPublicText === "function" ? window.gmPublicText : (v => v); // v9.61 — model adı gösterilmez
      const tip = [
        ENGINE_LABEL,
        routing?.reason ? pub(routing.reason) : "",
        routing?.visualSummary ? "Ekran özeti: " + routing.visualSummary : ""
      ].filter(Boolean).join(" · ");

      return html`<div ref=${wrapRef} class=${"gm-route-pill" + (analyzing ? " is-analyzing" : "") + (compact ? " is-compact" : "")} role="status" aria-live="polite" title=${tip || "Otomatik bağlam yönlendirmesi"}>
        <span class="gm-route-dot" aria-hidden="true"></span>
        ${analyzing
          ? html`<span class="gm-route-main gm-shimmer-text">Bağlam inceleniyor…</span>`
          : html`<span class="gm-route-main">
              <strong class="gm-route-repo">${repoLabel}</strong>
              <span class="gm-route-meta">${methodBadgeLabel(routing.method)}${confPct ? " " + confPct : ""}</span>
              ${!compact && routing.reason && html`<span class="gm-route-reason">${clip(pub(routing.reason), 68)}</span>`}
            </span>`}
        ${!analyzing && canSwitch && html`
          <button type="button" class="gm-route-switch-btn" aria-label="Çalışılan depoyu elle değiştir" aria-expanded=${menuOpen} title="Farklı bir seçili depoya geç" onClick=${() => setMenuOpen((v) => !v)}>
            <span>Değiştir</span>
            <${Icon} n="chevDown" s=${11}/>
          </button>
        `}
        ${menuOpen && canSwitch && html`
          <div class="gm-route-menu" role="menu" aria-label="Seçili depolar">
            ${repos.map((r) => html`
              <button key=${r.repo} type="button" role="menuitem" class=${"gm-route-menu-item" + (r.repo === repoLabel ? " is-active" : "")} aria-label=${"Aktif depoyu seç: " + r.repo} onClick=${() => { setMenuOpen(false); onSwitchRepo(r.repo, r.branch); }}>
                <span>${r.repo}</span>
                ${r.repo === repoLabel && html`<${Icon} n="check" s=${12}/>`}
              </button>
            `)}
          </div>
        `}
      </div>`;
    }

    function MultiRepoEmblem({ multi = false, kind = "github", analyzing = false }) {
      if (multi) {
        return html`<svg class=${"gm-mrepo-emblem" + (analyzing ? " is-analyzing" : "")} width="15" height="15" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="2" y="3.2" width="9.2" height="9.2" rx="2.4" stroke="currentColor" stroke-width="1.5" opacity="0.68"/>
          <rect x="6.4" y="6.2" width="9.6" height="9.6" rx="2.5" fill="var(--spectrum-panel, #181816)" stroke="currentColor" stroke-width="1.55"/>
          <circle cx="11.2" cy="11" r="2.1" fill="var(--spectrum-accent, #e09145)"/>
        </svg>`;
      }
      if (kind === "gitmapp") {
        return html`<svg class="gm-mrepo-emblem" width="14" height="14" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M9 1.8L15.4 5.5V12.5L9 16.2L2.6 12.5V5.5L9 1.8Z" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"/>
          <path d="M9 5.5L11.8 9L9 12.5L6.2 9L9 5.5Z" fill="var(--spectrum-accent, #e09145)"/>
        </svg>`;
      }
      return html`<${Icon} n="github" s=${14}/>`;
    }

    function WorkspaceHeroGraphic({ count = 1, analyzing = false, routed = false }) {
      const nodeCount = Math.min(3, Math.max(1, count));
      return html`<svg class=${"gm-mrepo-hero-art" + (analyzing ? " is-analyzing" : "") + (routed ? " is-routed" : "")} width="76" height="44" viewBox="0 0 76 44" fill="none" aria-hidden="true">
        <path d="M12 31C23 31 24 14 38 14C52 14 54 27 65 27" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-dasharray="2.5 3.5" opacity="0.34"/>
        <path d="M12 31C24 22 44 26 64 13" stroke="var(--spectrum-accent, #e09145)" stroke-width="1.3" stroke-linecap="round" opacity=${routed || analyzing ? "0.62" : "0.28"}/>
        <circle cx="12" cy="31" r="4.5" fill="var(--spectrum-panel, #181816)" stroke="currentColor" stroke-width="1.4" opacity="0.72"/>
        <circle cx="12" cy="31" r="1.7" fill="currentColor" opacity="0.72"/>
        ${nodeCount >= 2 && html`
          <circle cx="65" cy="27" r="4.2" fill="var(--spectrum-panel, #181816)" stroke="currentColor" stroke-width="1.35" opacity="0.58"/>
          <circle cx="65" cy="27" r="1.5" fill="currentColor" opacity="0.58"/>
        `}
        ${nodeCount >= 3 && html`
          <circle cx="64" cy="13" r="3.4" fill="var(--spectrum-panel, #181816)" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
        `}
        <circle class="gm-mrepo-hero-halo" cx="38" cy="14" r="9" fill="var(--spectrum-accent, #e09145)" opacity="0.16"/>
        <circle cx="38" cy="14" r="5.2" fill="var(--spectrum-panel, #181816)" stroke="var(--spectrum-accent, #e09145)" stroke-width="1.6"/>
        <circle class="gm-mrepo-hero-core" cx="38" cy="14" r="2.1" fill="var(--spectrum-accent, #e09145)"/>
      </svg>`;
    }

    function ConfidenceRing({ confidence = 0 }) {
      const pct = Math.max(0, Math.min(1, Number(confidence) || 0));
      const r = 6.5;
      const c = 2 * Math.PI * r;
      const offset = c * (1 - pct);
      return html`<svg class="gm-mrepo-conf-ring" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <circle cx="9" cy="9" r=${r} stroke="currentColor" stroke-width="2" opacity="0.18"/>
        <circle cx="9" cy="9" r=${r} stroke="var(--spectrum-accent, #e09145)" stroke-width="2" stroke-linecap="round" stroke-dasharray=${c.toFixed(2)} stroke-dashoffset=${offset.toFixed(2)} transform="rotate(-90 9 9)"/>
      </svg>`;
    }

    function StudioFlowRepoStrip() {
      return null;
    }

    function MultiRepoPopover({
      anchorRect,
      open,
      onClose,
      auth,
      myApps = [],
      api,
      multiRepoState,
      activeBranch = "",
      triggerRef = null,
      onSelectActive,
      onToggleRepo,
      onAddManual,
      onToggleAutoDetect,
      onConnectGithub
    }) {
      const popRef = useRef(null);
      const [query, setQuery] = useState("");
      const [manualRepo, setManualRepo] = useState("");
      const [ghRepos, setGhRepos] = useState([]);
      const [loadingGh, setLoadingGh] = useState(false);

      useEffect(() => {
        if (!open || !auth?.user || typeof api !== "function") return;
        let cancelled = false;
        setLoadingGh(true);
        api("GET", "/api/me/github/repos")
          .then((d) => {
            if (!cancelled && Array.isArray(d?.repos)) setGhRepos(d.repos);
          })
          .catch(() => {})
          .finally(() => { if (!cancelled) setLoadingGh(false); });
        return () => { cancelled = true; };
      }, [open, auth?.user?.id]);

      useEffect(() => {
        if (!open) return;
        const onKey = (e) => {
          if (e.key === "Escape") {
            onClose();
            triggerRef?.current?.focus?.();
          }
        };
        const onDown = (e) => {
          if (popRef.current && !popRef.current.contains(e.target) && !e.target.closest?.(".gm-repo-crumb")) {
            onClose();
          }
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("mousedown", onDown);
        return () => {
          document.removeEventListener("keydown", onKey);
          document.removeEventListener("mousedown", onDown);
        };
      }, [open, onClose, triggerRef]);

      const allCandidates = useMemo(() => {
        const selectedMap = new Map(
          (multiRepoState?.repos || []).map((r) => [r.repo.toLowerCase(), r])
        );
        const out = new Map();
        const mergeItem = (item) => {
          const n = normalizeRepoEntry(item);
          if (!n) return;
          const k = n.repo.toLowerCase();
          const sel = selectedMap.get(k);
          const prev = out.get(k);
          out.set(k, {
            ...(prev || {}),
            ...n,
            title: n.title || prev?.title || sel?.title || "",
            description: n.description || prev?.description || sel?.description || "",
            appId: n.appId || prev?.appId || sel?.appId || null,
            selected: Boolean(sel),
            isActive: Boolean(sel?.isActive)
          });
        };
        (multiRepoState?.repos || []).forEach(mergeItem);
        (ghRepos || []).forEach((g) => mergeItem({
          repo: g.full_name,
          kind: "github",
          branch: g.default_branch || "main",
          defaultBranch: g.default_branch || "main",
          description: g.description || "",
          private: Boolean(g.private)
        }));
        (myApps || []).forEach((a) => mergeItem({
          repo: a.repo || ("app:" + a.id),
          kind: a.repo ? "github" : "gitmapp",
          branch: a.branch || "main",
          title: a.title || "Gitmapp Projesi",
          description: a.kind || "",
          appId: a.id
        }));
        return Array.from(out.values());
      }, [multiRepoState?.repos, ghRepos, myApps]);

      const filtered = useMemo(() => {
        const q = foldTr(query);
        if (!q) return allCandidates;
        return allCandidates.filter((item) =>
          foldTr(item.repo + " " + item.title + " " + item.description).includes(q)
        );
      }, [allCandidates, query]);

      if (!open) return null;

      const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
      const vh = typeof window !== "undefined" ? window.innerHeight : 800;
      const popWidth = Math.min(404, vw - 16);
      const anchorTop = anchorRect?.top || 12;
      const anchorBottom = anchorRect?.bottom || 52;
      const openAbove = (vh - anchorBottom < 360) && (anchorTop > 360);
      const leftPos = Math.min(vw - popWidth - 8, Math.max(8, anchorRect?.left || 12));
      const popStyle = openAbove
        ? { bottom: Math.max(8, vh - anchorTop + 8) + "px", left: leftPos + "px", width: popWidth + "px" }
        : { top: Math.min(vh - 180, Math.max(8, anchorBottom + 8)) + "px", left: leftPos + "px", width: popWidth + "px" };

      const selectedRepos = multiRepoState?.repos || [];
      const routing = multiRepoState?.routing;
      const analyzing = Boolean(multiRepoState?.analyzing);
      const autoDetectOn = multiRepoState?.autoDetect !== false;
      const activeEntry = selectedRepos.find((r) => r.isActive) || selectedRepos[0] || null;
      const effectiveBranch = activeBranch || activeEntry?.branch || "main";
      const isRoutedActive = Boolean(activeEntry && routing?.detectedRepo === activeEntry.repo);
      const activeGhParts = activeEntry && activeEntry.kind !== "gitmapp" && activeEntry.repo.includes("/")
        ? activeEntry.repo.split("/")
        : null;

      const handleManualSubmit = (e) => {
        e.preventDefault();
        if (!manualRepo.trim()) return;
        const ok = Boolean(normalizeRepoId(manualRepo));
        onAddManual?.(manualRepo);
        if (ok) setManualRepo("");
      };

      const handleCloseBtn = () => {
        onClose();
        triggerRef?.current?.focus?.();
      };

      const node = html`<div ref=${popRef} class="gm-mrepo-popover" data-placement=${openAbove ? "top" : "bottom"} role="dialog" aria-label="Çoklu depo seçici" style=${popStyle}>
        <div class="gm-mrepo-head">
          <div class="gm-mrepo-title-row">
            <span class="gm-mrepo-head-emblem" aria-hidden="true">
              <${MultiRepoEmblem} multi=${selectedRepos.length > 1} kind=${activeEntry?.kind || "github"} analyzing=${analyzing}/>
            </span>
            <div class="gm-mrepo-title-stack">
              <strong>Çalışılan Depolar</strong>
              <span class="gm-mrepo-subtitle">Aktif çalışma alanı</span>
            </div>
            <span class="gm-mrepo-count">${selectedRepos.length} seçili</span>
          </div>
          <button type="button" class="gm-mrepo-close" aria-label="Depo seçiciyi kapat" title="Kapat" onClick=${handleCloseBtn}>
            <${Icon} n="x" s=${15}/>
          </button>
        </div>

        ${activeEntry && html`
          <div class="gm-mrepo-active-card">
            <div class="gm-mrepo-active-top">
              <span class="gm-mrepo-active-label">
                <i class=${"gm-mrepo-live-dot" + (analyzing ? " is-analyzing" : "")} aria-hidden="true"></i>
                <span>Aktif çalışma</span>
              </span>
              <span class="gm-mrepo-branch" title=${effectiveBranch}>
                <${Icon} n="branch" s=${11}/>
                <span>${effectiveBranch}</span>
              </span>
            </div>
            <div class="gm-mrepo-active-body">
              <div class="gm-mrepo-active-text">
                ${activeEntry.kind === "gitmapp"
                  ? html`<div class="gm-mrepo-active-name">${activeEntry.title || "Gitmapp Projesi"}</div><div class="gm-mrepo-active-kind">Gitmapp projesi</div>`
                  : activeGhParts
                    ? html`<div class="gm-mrepo-active-name"><span class="gm-mrepo-owner">${activeGhParts[0]}/</span>${activeGhParts[1]}</div>`
                    : html`<div class="gm-mrepo-active-name">${displayRepoText(activeEntry, false)}</div>`}
              </div>
              <${WorkspaceHeroGraphic} count=${selectedRepos.length} analyzing=${analyzing} routed=${isRoutedActive}/>
            </div>
            <div class=${"gm-mrepo-routing-row" + (analyzing ? " is-analyzing" : isRoutedActive ? " is-routed" : "")}>
              ${analyzing
                ? html`<i class="gm-mrepo-live-dot is-analyzing" aria-hidden="true"></i><span class="gm-shimmer-text">Bağlam inceleniyor…</span>`
                : isRoutedActive
                  ? html`
                      ${routing?.confidence ? html`<${ConfidenceRing} confidence=${routing.confidence}/>` : null}
                      <span class="gm-mrepo-route-badge">${methodBadgeLabel(routing.method)}${routing?.confidence ? " %" + Math.round(Number(routing.confidence) * 100) : ""}</span>
                      ${routing?.reason && html`<span class="gm-mrepo-active-reason">${clip(typeof window.gmPublicText === "function" ? window.gmPublicText(routing.reason) : routing.reason, 110)}</span>`}
                    `
                  : autoDetectOn
                    ? html`<i class="gm-mrepo-live-dot is-ready" aria-hidden="true"></i><span>Otomatik yönlendirme hazır</span>`
                    : html`<span class="gm-mrepo-route-off">Otomatik algılama kapalı</span>`}
            </div>
          </div>
        `}

        ${(() => {
          const otherSelected = selectedRepos.filter((r) => !r.isActive);
          return otherSelected.length > 0 && html`
          <div class="gm-mrepo-selected-strip" role="region" aria-label="Diğer seçili depolar arasında hızlı geçiş">
            ${otherSelected.map((r) => html`
              <button
                key=${r.repo}
                type="button"
                class="gm-mrepo-chip"
                aria-pressed="false"
                aria-label=${"Aktif depo yap: " + (r.kind === "gitmapp" ? (r.title || "Gitmapp Projesi") : r.repo)}
                title=${r.repo + (r.branch ? " (" + r.branch + ")" : "")}
                onClick=${() => onSelectActive?.(r)}
              >
                <${Icon} n=${r.kind === "gitmapp" ? "sparkles" : "github"} s=${11}/>
                <span>${displayRepoText(r, true)}</span>
              </button>
            `)}
          </div>
        `;})()}

        <label class="gm-mrepo-auto">
          <span class="gm-mrepo-auto-ico" aria-hidden="true">
            <${Icon} n="sparkles" s=${14}/>
          </span>
          <span class="gm-mrepo-auto-text">
            <strong>Otomatik algıla</strong>
            <small>Görsel, ses ve metin ile otomatik algılama</small>
          </span>
          <span class=${"gm-mrepo-switch-state" + (autoDetectOn ? " is-on" : "")}>${autoDetectOn ? "Açık" : "Kapalı"}</span>
          <span class="gm-mrepo-switch-wrap">
            <input type="checkbox" class="gm-mrepo-switch-input" checked=${autoDetectOn} aria-label="Görsel ve ses ile otomatik depo algıla" onChange=${(e) => onToggleAutoDetect?.(e.target.checked)}/>
            <span class="gm-mrepo-switch-ui" aria-hidden="true"><span class="gm-mrepo-switch-thumb"></span></span>
          </span>
        </label>

        <div class="gm-mrepo-search-row">
          <div class="gm-mrepo-search-wrap">
            <span class="gm-mrepo-search-ico" aria-hidden="true"><${Icon} n="search" s=${14}/></span>
            <input type="search" class="gm-mrepo-search" placeholder="Depo veya proje ara…" aria-label="Depo veya proje ara" value=${query} onInput=${(e) => setQuery(e.target.value)}/>
            ${query && html`
              <button type="button" class="gm-mrepo-search-clear" aria-label="Aramayı temizle" title="Temizle" onClick=${() => setQuery("")}>
                <${Icon} n="x" s=${13}/>
              </button>
            `}
          </div>
          ${auth?.user && html`
            <button type="button" class=${"gm-mrepo-refresh" + (loadingGh ? " is-spinning" : "")} aria-label="GitHub depolarını yenile" title="GitHub depolarını yenile" onClick=${() => {
              if (typeof api !== "function") return;
              setLoadingGh(true);
              api("GET", "/api/me/github/repos").then((d) => { if (Array.isArray(d?.repos)) setGhRepos(d.repos); }).catch(() => {}).finally(() => setLoadingGh(false));
            }}>
              <${Icon} n="refresh" s=${14}/>
            </button>
          `}
        </div>

        <div class="gm-mrepo-list" role="list" aria-label="Kullanılabilir depolar">
          ${loadingGh && !filtered.length && html`<div class="gm-mrepo-empty">GitHub depoları yükleniyor…</div>`}
          ${!loadingGh && !filtered.length && html`<div class="gm-mrepo-empty">Eşleşen depo bulunamadı. Aşağıdan sahip/depo olarak ekleyebilirsin.</div>`}
          ${filtered.map((item) => html`
            <div key=${item.repo} class=${"gm-mrepo-item" + (item.selected ? " is-selected" : "") + (item.isActive ? " is-active" : "")} role="listitem">
              <label class="gm-mrepo-check-wrap">
                <input type="checkbox" checked=${item.selected} aria-label=${"Çoklu çalışmaya ekle: " + item.repo} onChange=${() => onToggleRepo?.(item)}/>
              </label>
              <button type="button" class="gm-mrepo-pick" aria-label=${"Aktif depo yap: " + item.repo} onClick=${() => onSelectActive?.(item)}>
                <span class=${"gm-mrepo-pick-icon" + (item.kind === "gitmapp" ? " is-gitmapp" : "")} aria-hidden="true">
                  <${Icon} n=${item.kind === "gitmapp" ? "sparkles" : "github"} s=${14}/>
                  ${item.private && html`<span class="gm-mrepo-lock-dot" aria-hidden="true"></span>`}
                </span>
                <span class="gm-mrepo-pick-body">
                  <span class="gm-mrepo-pick-name">${item.kind === "gitmapp" ? (item.title || "Gitmapp Projesi") : item.repo}</span>
                  ${(item.description || item.branch) && html`<span class="gm-mrepo-pick-meta">${[item.kind === "gitmapp" ? "Gitmapp projesi" : item.branch, item.private ? "Özel" : "", clip(item.description, 44)].filter(Boolean).join(" · ")}</span>`}
                </span>
                ${item.isActive
                  ? html`<span class="gm-mrepo-badge is-active"><i class="gm-mrepo-badge-dot" aria-hidden="true"></i>Aktif</span>`
                  : item.selected
                    ? html`<span class="gm-mrepo-badge">Seçili</span>`
                    : null}
              </button>
            </div>
          `)}
        </div>

        <form class="gm-mrepo-manual" onSubmit=${handleManualSubmit}>
          <input type="text" class="gm-mrepo-manual-input" placeholder="sahip/depo ekle (ör. kullanici/proje)" aria-label="GitHub deposu ekle (sahip/depo)" value=${manualRepo} onInput=${(e) => setManualRepo(e.target.value)}/>
          <button type="submit" class="gm-mrepo-manual-btn" aria-label="Depoyu listeye ekle">Ekle</button>
        </form>
        ${multiRepoState?.lastError && html`<div class="gm-mrepo-err">${multiRepoState.lastError}</div>`}
        ${auth?.user && !ghRepos.length && !loadingGh && typeof onConnectGithub === "function" && html`
          <button type="button" class="gm-mrepo-connect-gh" onClick=${() => { onClose(); onConnectGithub(); }}>
            <${Icon} n="github" s=${13}/>
            <span>Tüm GitHub depolarını görmek için GitHub bağla</span>
          </button>
        `}
      </div>`;

      if (typeof ReactDOM !== "undefined" && typeof ReactDOM.createPortal === "function" && typeof document !== "undefined") {
        return ReactDOM.createPortal(node, document.body);
      }
      return node;
    }

    function MultiRepoTopBarPill({
      auth,
      myApps = [],
      api,
      multiRepoState,
      activeBranch = "",
      activeWorkTitle = "",
      onSelectActiveRepo,
      onConnectGithub
    }) {
      const [open, setOpen] = useState(false);
      const [anchorRect, setAnchorRect] = useState(null);
      const btnRef = useRef(null);

      const summary = useMemo(
        () => formatTopBarSummary(multiRepoState?.repos || [], multiRepoState?.activeRepo || "", { connected: Boolean(auth?.user) }),
        [multiRepoState?.repos, multiRepoState?.activeRepo, auth?.user?.id]
      );

      const activeEntry = useMemo(
        () => (multiRepoState?.repos || []).find((r) => r.isActive) || (multiRepoState?.repos || [])[0] || null,
        [multiRepoState?.repos]
      );

      const effectiveBranch = activeBranch || summary.activeBranch || "";

      const toggleOpen = () => {
        if (!open && btnRef.current) {
          setAnchorRect(btnRef.current.getBoundingClientRect());
        }
        setOpen((v) => !v);
      };

      const routing = multiRepoState?.routing;
      const showAutoMark = Boolean(multiRepoState?.analyzing || (routing?.detectedRepo && routing.detectedRepo === summary.activeRepo && routing.method && routing.method !== "local"));

      return html`<div class="gm-repo-crumb-wrap">
        <button ref=${btnRef} type="button" class=${"gm-repo-crumb" + (open ? " is-open" : "") + (multiRepoState?.analyzing ? " is-analyzing" : "") + (summary.count > 0 ? " has-repos" : "")} aria-haspopup="dialog" aria-expanded=${open} aria-label=${"Çalışılan depolar: " + summary.joined + (summary.overflowCount ? " +" + summary.overflowCount : "")} title=${summary.tooltip} onClick=${toggleOpen}>
          <span class="gm-repo-crumb-ico" aria-hidden="true">
            <${MultiRepoEmblem} multi=${summary.count > 1} kind=${activeEntry?.kind || "github"} analyzing=${Boolean(multiRepoState?.analyzing)}/>
          </span>
          <span class="gm-repo-crumb-joined">${summary.joined}</span>
          <span class="gm-repo-crumb-short">${summary.shortLabel}</span>
          ${summary.overflowCount > 0 && html`<span class="gm-repo-crumb-more">+${summary.overflowCount}</span>`}
          ${summary.count > 0 && effectiveBranch && html`
            <span class="gm-repo-crumb-branch" title=${effectiveBranch}>
              <${Icon} n="branch" s=${11}/>
              <span>${effectiveBranch}</span>
            </span>
          `}
          ${activeWorkTitle && html`<span class="gm-repo-crumb-work" aria-hidden="true">/ ${clip(activeWorkTitle, 34)}</span>`}
          ${showAutoMark && html`<span class="gm-repo-crumb-ai" aria-hidden="true"></span>`}
          <span class="gm-repo-crumb-chev" aria-hidden="true"><${Icon} n="chevDown" s=${11}/></span>
        </button>
        <${MultiRepoPopover}
          anchorRect=${anchorRect}
          open=${open}
          onClose=${() => setOpen(false)}
          auth=${auth}
          myApps=${myApps}
          api=${api}
          multiRepoState=${multiRepoState}
          activeBranch=${effectiveBranch}
          triggerRef=${btnRef}
          onSelectActive=${(item) => {
            store.setActiveRepo(item.repo, { branch: item.branch, api, user: auth?.user, entry: item });
            onSelectActiveRepo?.(item);
          }}
          onToggleRepo=${(item) => store.toggleRepo(item, { api, user: auth?.user })}
          onAddManual=${(val) => store.addManualRepo(val, { api, user: auth?.user, setActive: true })}
          onToggleAutoDetect=${(v) => store.setAutoDetect(v)}
          onConnectGithub=${onConnectGithub}
        />
      </div>`;
    }

    return {
      MultiRepoTopBarPill,
      MultiRepoPopover,
      RepoRoutingPill,
      StudioFlowRepoStrip
    };
  }

  const store = createStore();

  global.GitmappMultiRepo = {
    ENGINE_LABEL,
    normalizeRepoId,
    normalizeRepoEntry,
    dedupeRepos,
    formatTopBarSummary,
    extractPastedImages,
    fileToCompactDataUrl,
    localMatchRepos,
    store,
    components
  };
})(typeof window !== "undefined" ? window : globalThis);
