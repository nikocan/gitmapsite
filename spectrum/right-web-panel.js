/* Gitmapp v6.71.0 — Canlı Web Explorer, Sihirli Işık Yakalama, Tasarım DNA & Stüdyo Aktarım Paneli */
window.GitmappRightWebPanel = function ({ React, html, Icon, api, copyText, toast }) {
  const { useState, useEffect, useRef, useMemo } = React;

  const BOOKMARKS = [
    { label: "GitHub", url: "https://github.com" },
    { label: "MDN Web", url: "https://developer.mozilla.org" },
    { label: "Wikipedia", url: "https://tr.wikipedia.org" },
    { label: "Example", url: "https://example.com" }
  ];

  const QUICK_COMMANDS = [
    { cmd: "/plan", title: "Mimari plan çıkar", desc: "Önce ekranları, veri modelini ve görevleri planla", text: "Bu proje için önce ekranları, veri modelini ve adım adım uygulama planını çıkar: " },
    { cmd: "/tasarım", title: "Antigravity UI yenile", desc: "Koyu/açık tema, kontrast ve mikro etkileşimleri yükselt", text: "Arayüzü Antigravity tarzı sade, yüksek kontrastlı ve pürüzsüz mikro etkileşimlerle yenile: " },
    { cmd: "/oyun", title: "Etkileşimli 2D/3D oyun", desc: "60fps Canvas oyun döngüsü, skor ve klavye/dokunmatik kontrol", text: "Akıcı 60fps Canvas döngüsü, skor tablosu ve mobil kontrolleri olan bir oyun yap: " },
    { cmd: "/incele", title: "Kod ve hata denetimi", desc: "Erişilebilirlik, responsive ve mantık hatalarını bul", text: "Mevcut projedeki arayüz, responsive ve mantık hatalarını inceleyip düzelt." },
    { cmd: "@bağlantı", title: "API / Eklenti bağla", desc: "GitHub, Supabase, WhatsApp veya özel API ekle", text: "Projeye gerçek veri/eklenti entegrasyonu ekle: " }
  ];

  const INTENTS = [
    { id: "clone", title: "Birebir düzenle", desc: "Tüm HTML, stil, efekt, script ve ikonlarla doğrudan Stüdyo'ya al." },
    { id: "adapt", title: "Bu tasarımı kullan", desc: "Renk paleti, tipografi ve düzeni koru; kendi fikrime yapay zekâyla uyarla." },
    { id: "app", title: "Uygulamaya çevir", desc: "Bu tasarım diliyle çalışan etkileşimli bir uygulama geliştir." },
    { id: "add-page", title: "Projeme sayfa ekle", desc: "Kayıtlı projelerimden birine yeni ekran olarak ekle." }
  ];

  const normalizeUrl = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(s) || /^127\.0\.0\.1(:\d+)?/i.test(s) || /^localhost(:\d+)?/i.test(s)) return "https://" + s;
    return "";
  };

  const toDesignProfile = (dna, overrides) => {
    if (!dna) return null;
    const roles = { ...(dna.palette?.roles || {}), ...(overrides || {}) };
    return {
      host: dna.host || "",
      roles,
      palette: (dna.palette?.colors || []).map((c) => c.hex).slice(0, 14),
      fonts: (dna.typography?.fonts || []).map((f) => f.name).slice(0, 4),
      avgRadius: dna.styles?.avgRadius,
      glass: !!dna.styles?.glass,
      mobileReady: !!dna.mobile?.mobileReady,
      effects: (dna.effects?.keyframes || []).slice(0, 12),
      features: (dna.features || []).slice(0, 10)
    };
  };

  const doCopy = (val, msg) => {
    if (copyText) return copyText(val, toast || (() => {}), msg || "Kopyalandı");
    try { navigator.clipboard?.writeText(val); } catch {}
    toast?.(msg || "Kopyalandı");
  };

  // İstemcide anında renk ve mobil önizleme güncellemesi (sunucuya tekrar gitmeden hızlı geri bildirim)
  function applyQuickOverrides(baseHtml, overrides, mobileConvert) {
    let out = String(baseHtml || "");
    if (!out) return out;
    const safeHex = (v) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "");
    const lines = [];
    if (overrides) {
      if (safeHex(overrides.primary)) lines.push(`--renk-ana:${overrides.primary};--primary:${overrides.primary};`);
      if (safeHex(overrides.accent)) lines.push(`--renk-vurgu:${overrides.accent};--accent:${overrides.accent};`);
      if (safeHex(overrides.background)) lines.push(`--renk-zemin:${overrides.background};`);
      if (safeHex(overrides.text)) lines.push(`--renk-metin:${overrides.text};`);
    }
    let extra = "";
    if (lines.length) {
      extra += `<style data-gm-live-ov="1">:root{${lines.join("")}}${safeHex(overrides?.background) ? `body{background:${overrides.background}!important}` : ""}${safeHex(overrides?.text) ? `body{color:${overrides.text}!important}` : ""}</style>`;
    }
    if (mobileConvert && !out.includes("data-gm-mobile-adapt")) {
      extra += `<style data-gm-mobile-adapt="1">html,body{max-width:100vw!important;overflow-x:hidden!important}img,video,svg,canvas,iframe{max-width:100%!important;height:auto}table{display:block;max-width:100%;overflow-x:auto}@media(max-width:640px){section,header,footer,main,.container,[class*="container"]{max-width:100%!important;padding-inline:14px!important}[style*="grid-template-columns"]{grid-template-columns:1fr!important}}</style>`;
    }
    if (!extra) return out;
    return /<\/head>/i.test(out) ? out.replace(/<\/head>/i, extra + "</head>") : extra + out;
  }

  function RightWebPanel({ open, onClose, onSendPrompt, onImportToStudio, onAddPageToProject, myApps = [], go, auth, openAuth, context, ServerWorkspace, panelIntent, onOpenStudioTab }) {
    const [tab, setTab] = useState("web");
    const [serverSubTab, setServerSubTab] = useState("hosting"); // "hosting" | "files" | "mail" | "ai"
    const [moreMenuOpen, setMoreMenuOpen] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [outDevice, setOutDevice] = useState("desktop"); // "desktop" | "mobile"
    const [outRefresh, setOutRefresh] = useState(0);
    const [quickCmd, setQuickCmd] = useState("");

    // Kod & GitHub Depo Dosya Gezgini (Sihirli Kutu içi)
    const [codeSource, setCodeSource] = useState("project"); // "project" | "github"
    const [ghRepo, setGhRepo] = useState("");
    const [ghBranch, setGhBranch] = useState("");
    const [ghTree, setGhTree] = useState([]);
    const [ghTreeBusy, setGhTreeBusy] = useState(false);
    const [ghTreeErr, setGhTreeErr] = useState("");
    const [ghFileQuery, setGhFileQuery] = useState("");
    const [activeCodeFile, setActiveCodeFile] = useState({ path: "index.html", content: "", source: "project" });
    const [ghFileBusy, setGhFileBusy] = useState(false);

    const [viewMode, setViewMode] = useState("live"); // "live" | "reader" | "embed"
    const [device, setDevice] = useState("desktop"); // "desktop" | "mobile"
    const [wide, setWide] = useState(false);
    const [width, setWidth] = useState(() => {
      try {
        const saved = Number(localStorage.getItem("gmRightPanelWidth"));
        if (Number.isFinite(saved) && saved >= 280 && saved <= 900) return saved;
      } catch {}
      return 520;
    });
    const [resizing, setResizing] = useState(false);

    const [typedUrl, setTypedUrl] = useState("https://example.com");
    const [activeUrl, setActiveUrl] = useState("");
    const [history, setHistory] = useState([]);
    const [histIdx, setHistIdx] = useState(-1);

    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [livePage, setLivePage] = useState(null);
    const [liveMobileInfo, setLiveMobileInfo] = useState(null);
    const [pageData, setPageData] = useState(null);
    const [selectedIdx, setSelectedIdx] = useState([]);

    // Sihirli Işık Yakalama & Sıralı Çoklu Sayfa Kuyruğu
    const [capturing, setCapturing] = useState(false);
    const [captureStep, setCaptureStep] = useState("");
    const [magicHover, setMagicHover] = useState(false);
    const [queue, setQueue] = useState([]); // [{ id, url, title, html, dna }]
    const [bundling, setBundling] = useState(false);

    // Yakalama & Özellikler Modalı Durumu
    const [captureModal, setCaptureModal] = useState(null); // { capture, isMulti, pagesCount }
    const [capTab, setCapTab] = useState("use"); // "use" | "palette" | "parts" | "options"
    const [capDevice, setCapDevice] = useState("desktop");
    const [capMode, setCapMode] = useState("clone"); // "clone" | "sections" | "design-system"
    const [capMobileConvert, setCapMobileConvert] = useState(false);
    const [capSections, setCapSections] = useState([]);
    const [capColors, setCapColors] = useState({});
    const [capOpts, setCapOpts] = useState({
      includeStyles: true,
      includeFonts: true,
      includeEffects: true,
      includeScripts: true,
      includeIcons: true,
      includeImages: true,
      localizeAssets: true
    });
    const [intent, setIntent] = useState("adapt");
    const [projTitle, setProjTitle] = useState("");
    const [projKind, setProjKind] = useState("site");
    const [projGoal, setProjGoal] = useState("");
    const [targetAppId, setTargetAppId] = useState("");
    const [consentOk, setConsentOk] = useState(true);
    const [savingStudio, setSavingStudio] = useState(false);

    const [tplSector, setTplSector] = useState("all");
    const [tplQuery, setTplQuery] = useState("");
    const abortRef = useRef(null);
    const liveFrameRef = useRef(null);
    const pendingSnapRef = useRef(null);

    const catalog50 = window.GM_PREMIUM_MOBILE_50 || { SECTORS: [], TEMPLATES: [] };
    const filteredTemplates = catalog50.TEMPLATES.filter((t) => {
      if (tplSector !== "all" && t.sector !== tplSector) return false;
      const q = tplQuery.trim().toLowerCase();
      if (!q) return true;
      return (t.title + " " + t.subtitle + " " + t.sectorLabel + " " + t.skills.join(" ")).toLowerCase().includes(q);
    });

    // Dışarıdan gelen Sihirli Kutu komutlarını (Sunucu Dosyaları, Repo Dosyaları, Çıktı) yakala
    useEffect(() => {
      if (!panelIntent || !panelIntent.nonce) return;
      if (panelIntent.tab) setTab(panelIntent.tab);
      if (panelIntent.serverTab) setServerSubTab(panelIntent.serverTab);
      if (panelIntent.repo) {
        setGhRepo(panelIntent.repo);
        setGhBranch(panelIntent.branch || "");
        setCodeSource("github");
      }
      setMoreMenuOpen(false);
    }, [panelIntent?.nonce]);

    useEffect(() => {
      if (context?.repo && !ghRepo) {
        setGhRepo(context.repo);
        if (context.branch) setGhBranch(context.branch);
      }
    }, [context?.repo, context?.branch]);

    const liveOutputHtml = useMemo(() => {
      if (context?.html) return context.html;
      try { return window.__gmStudio?.getHtml?.() || ""; } catch { return ""; }
    }, [context?.html, context?.title, open, tab, outRefresh]);

    async function loadGithubTree(repoName, branchName) {
      const target = String(repoName || ghRepo || context?.repo || "").trim();
      if (!target || !api) return;
      setGhTreeBusy(true);
      setGhTreeErr("");
      try {
        const qs = "?repo=" + encodeURIComponent(target) + (branchName ? "&branch=" + encodeURIComponent(branchName) : "");
        const res = await api("GET", "/api/me/github/tree" + qs);
        setGhRepo(res.repo || target);
        setGhBranch(res.branch || branchName || "main");
        setGhTree(Array.isArray(res.items) ? res.items : []);
      } catch (err) {
        setGhTree([]);
        setGhTreeErr(err?.message || "Depo dosya ağacı okunamadı.");
      } finally {
        setGhTreeBusy(false);
      }
    }

    async function openGithubFile(filePath) {
      const target = ghRepo || context?.repo || "";
      if (!target || !filePath || !api) return;
      setGhFileBusy(true);
      try {
        const qs = `?repo=${encodeURIComponent(target)}&path=${encodeURIComponent(filePath)}` + (ghBranch ? `&ref=${encodeURIComponent(ghBranch)}` : "");
        const res = await api("GET", "/api/me/github/file" + qs);
        setActiveCodeFile({ path: res.path || filePath, content: res.content || "", source: "github", size: res.size || 0 });
      } catch (err) {
        toast?.(err?.message || "Dosya okunamadı");
      } finally {
        setGhFileBusy(false);
      }
    }

    useEffect(() => {
      if (open && tab === "code" && codeSource === "github" && (ghRepo || context?.repo)) {
        loadGithubTree(ghRepo || context?.repo, ghBranch || context?.branch || "");
      }
    }, [open, tab, codeSource, ghRepo, ghBranch]);

    const projectVirtualFiles = useMemo(() => {
      const src = String(liveOutputHtml || "");
      if (!src) return [];
      const cssMatches = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].trim()).filter(Boolean);
      const jsMatches = [...src.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1].trim()).filter(Boolean);
      return [
        { path: "index.html", content: src, size: src.length },
        ...(cssMatches.length ? [{ path: "styles/main.css", content: cssMatches.join("\n\n"), size: cssMatches.join("\n\n").length }] : []),
        ...(jsMatches.length ? [{ path: "scripts/app.js", content: jsMatches.join("\n\n"), size: jsMatches.join("\n\n").length }] : [])
      ];
    }, [liveOutputHtml]);

    function submitQuickCmd(e) {
      e.preventDefault();
      const text = quickCmd.trim();
      if (!text) return;
      let prefix = "";
      if (tab === "code" && activeCodeFile?.path) prefix = `[${activeCodeFile.source === "github" ? (ghRepo + "/" + activeCodeFile.path) : activeCodeFile.path}] `;
      else if (tab === "web" && activeUrl) prefix = `[Web: ${activeUrl}] `;
      else if (tab === "server") prefix = `[Sunucu] `;
      setQuickCmd("");
      onSendPrompt?.(prefix + text);
    }

    useEffect(() => {
      const shell = document.querySelector(".app.work-shell");
      if (!shell) return;
      shell.classList.toggle("ag-right-open", !!open);
      shell.classList.toggle("ag-right-wide", !!(open && wide));
      shell.style.setProperty("--ag-panel-w", width + "px");
      return () => { shell.classList.remove("ag-right-open", "ag-right-wide"); };
    }, [open, wide, width]);

    useEffect(() => {
      if (!open) return;
      const onKey = (e) => {
        if (e.key === "Escape") {
          if (captureModal) setCaptureModal(null);
          else if (moreMenuOpen) setMoreMenuOpen(false);
          else if (fullscreen) setFullscreen(false);
          else onClose();
        }
      };
      addEventListener("keydown", onKey);
      return () => removeEventListener("keydown", onKey);
    }, [open, captureModal, onClose]);

    useEffect(() => () => abortRef.current?.abort(), []);

    // Canlı iframe köprüsünden gelen gezinme, mobil ölçüm ve snapshot mesajlarını dinle
    useEffect(() => {
      const onMsg = (ev) => {
        const d = ev.data;
        if (!d || d.gm !== "explorer") return;
        if (liveFrameRef.current && ev.source !== liveFrameRef.current.contentWindow) return;
        if (d.type === "ready") {
          if (d.mobile) setLiveMobileInfo(d.mobile);
          if (d.title) setLivePage((prev) => prev ? { ...prev, title: d.title } : prev);
        } else if (d.type === "nav" && d.url) {
          loadPage(d.url, true, "live");
        } else if (d.type === "snapshot" && pendingSnapRef.current && d.requestId === pendingSnapRef.current.id) {
          const { resolve, timer } = pendingSnapRef.current;
          clearTimeout(timer);
          pendingSnapRef.current = null;
          resolve(d.error ? null : d);
        }
      };
      addEventListener("message", onMsg);
      return () => removeEventListener("message", onMsg);
    }, [device, histIdx]);

    function startResize(e) {
      e.preventDefault();
      setResizing(true);
      try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
      window.GitmappGestures?.setGlobalDrag?.(true);
      const startX = e.clientX;
      const startW = width;
      let latest = startW;
      const move = (ev) => {
        const vw = window.innerWidth || 1024;
        const maxW = Math.min(920, Math.max(320, vw - 16));
        const raw = startW + (startX - ev.clientX);
        latest = raw;
        const next = Math.max(260, Math.min(maxW, Math.round(raw)));
        setWidth(next);
        if (wide && next < 560) setWide(false);
      };
      const up = () => {
        setResizing(false);
        window.GitmappGestures?.setGlobalDrag?.(false);
        removeEventListener("pointermove", move);
        removeEventListener("pointerup", up);
        removeEventListener("pointercancel", up);
        if (latest < 210) {
          onClose?.();
          return;
        }
        try { localStorage.setItem("gmRightPanelWidth", String(Math.max(320, Math.min(880, Math.round(latest))))); } catch {}
      };
      addEventListener("pointermove", move);
      addEventListener("pointerup", up);
      addEventListener("pointercancel", up);
    }

    async function loadPage(raw, pushHistory = true, forceMode = null, forceDevice = null) {
      const url = normalizeUrl(raw);
      if (!url) { setError("Geçerli bir https:// web adresi girin."); return; }
      const mode = forceMode || viewMode;
      const dev = forceDevice || device;
      setTypedUrl(url);
      setActiveUrl(url);
      setError("");
      setLiveMobileInfo(null);
      if (pushHistory) {
        setHistory((prev) => {
          const next = [...prev.slice(0, histIdx + 1), url].slice(-16);
          setHistIdx(next.length - 1);
          return next;
        });
      }
      if (mode === "embed") return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setBusy(true);
      setSelectedIdx([]);
      try {
        if (mode === "live") {
          const res = await api("POST", "/api/explorer/live", { url, device: dev }, ctrl.signal);
          if (abortRef.current !== ctrl) return;
          const p = res.page || null;
          setLivePage(p);
          if (p?.finalUrl) { setTypedUrl(p.finalUrl); setActiveUrl(p.finalUrl); }
          if (p?.mobile) setLiveMobileInfo(p.mobile);
        } else {
          const res = await api("POST", "/api/studio/web-reference", { url }, ctrl.signal);
          if (abortRef.current !== ctrl) return;
          setPageData(res.page || null);
        }
      } catch (err) {
        if (!ctrl.signal.aborted && abortRef.current === ctrl) {
          if (mode === "live") setLivePage(null);
          else setPageData(null);
          if (err.status === 401) {
            setError("Canlı Web ekranını ve sihirli yakalamayı kullanmak için giriş yapın.");
            openAuth?.("Canlı Web Explorer için giriş yapın.");
          } else {
            setError(err.message || "Sayfa açılamadı. Adresi kontrol edin veya 'Doğrudan' modunu deneyin.");
          }
        }
      } finally {
        if (abortRef.current === ctrl) { abortRef.current = null; setBusy(false); }
      }
    }

    function navHistory(delta) {
      const next = histIdx + delta;
      if (next < 0 || next >= history.length) return;
      setHistIdx(next);
      loadPage(history[next], false);
    }

    function requestLiveSnapshot() {
      return new Promise((resolve) => {
        const win = liveFrameRef.current?.contentWindow;
        if (!win || viewMode !== "live" || !livePage) return resolve(null);
        const id = "snap-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
        const timer = setTimeout(() => {
          if (pendingSnapRef.current?.id === id) pendingSnapRef.current = null;
          resolve(null);
        }, 1600);
        pendingSnapRef.current = { id, resolve, timer };
        try { win.postMessage({ gm: "explorer-cmd", cmd: "snapshot", requestId: id }, "*"); }
        catch { clearTimeout(timer); pendingSnapRef.current = null; resolve(null); }
      });
    }

    function openCapturedModal(cap, extra = {}) {
      const dna = cap.dna || {};
      const mobileReady = !!dna.mobile?.mobileReady;
      setCaptureModal({ capture: cap, isMulti: !!extra.isMulti, pagesCount: extra.pagesCount || 1 });
      setCapTab("use");
      setCapDevice(mobileReady ? "mobile" : device);
      setCapMode("clone");
      setCapMobileConvert(!mobileReady);
      setCapSections((cap.sections || []).map((s) => s.id));
      setCapColors(dna.palette?.roles ? { ...dna.palette.roles } : {});
      setProjTitle((extra.title || cap.title || dna.host || "Web Tasarımı").slice(0, 72));
      setProjKind("site");
      setIntent("adapt");
      setProjGoal("");
      setTargetAppId(myApps[0]?.id || "");
      setConsentOk(true);
    }

    async function magicCapture({ addToQueueOnly = false, customOpts = null } = {}) {
      const url = activeUrl || normalizeUrl(typedUrl);
      if (!url) { toast?.("Önce bir web adresi açın."); return; }
      if (!auth?.user) {
        openAuth?.("Sihirli yakalama ve Stüdyo aktarımı için giriş yapın.");
        return;
      }
      if (capturing) return;
      setCapturing(true);
      setCaptureStep("Sihirli ışık çerçevesi sayfayı tarıyor…");
      setError("");
      try {
        const snap = await requestLiveSnapshot();
        setCaptureStep("Renk paleti, stiller, efektler ve ikonlar çıkarılıyor…");
        const opts = customOpts || capOpts;
        const res = await api("POST", "/api/explorer/capture", {
          url,
          device,
          consent: true,
          liveSnapshot: snap ? { url: snap.url, title: snap.title, html: snap.html, liveMeta: snap.liveMeta } : null,
          options: {
            ...opts,
            mode: "clone",
            mobileConvert: false
          }
        });
        const cap = res.capture;
        if (!cap) throw new Error("Yakalama verisi alınamadı.");
        setCaptureStep("Çalıştırılabilir paket hazır!");
        if (addToQueueOnly) {
          setQueue((prev) => {
            const exists = prev.some((x) => x.url === cap.url);
            const item = { id: cap.id, url: cap.url, title: cap.title || cap.dna?.host || "Sayfa", html: cap.html, dna: cap.dna, capture: cap };
            return exists ? prev.map((x) => x.url === cap.url ? item : x) : [...prev, item].slice(-12);
          });
          toast?.("Sayfa sıraya eklendi (" + (cap.title || cap.url) + ")");
        } else {
          openCapturedModal(cap);
        }
      } catch (err) {
        setError(err.message || "Sayfa yakalanamadı.");
        toast?.(err.message || "Sayfa yakalanamadı.");
      } finally {
        setTimeout(() => { setCapturing(false); setCaptureStep(""); }, 350);
      }
    }

    async function recaptureWithOptions() {
      if (!captureModal?.capture?.url || capturing) return;
      setCapturing(true);
      setCaptureStep("Seçilen özelliklerle yeniden paketleniyor…");
      try {
        const res = await api("POST", "/api/explorer/capture", {
          url: captureModal.capture.url,
          device: capDevice,
          consent: true,
          options: {
            ...capOpts,
            mode: capMode,
            sectionIds: capSections,
            mobileConvert: capMobileConvert,
            colorOverrides: capColors,
            title: projTitle
          }
        });
        if (res.capture) {
          setCaptureModal((prev) => prev ? { ...prev, capture: res.capture } : null);
          toast?.("Seçtiğin özelliklerle yeniden paketlendi");
        }
      } catch (err) {
        toast?.(err.message || "Yeniden paketlenemedi.");
      } finally {
        setCapturing(false);
        setCaptureStep("");
      }
    }

    async function bundleQueueAndOpen() {
      if (!queue.length || bundling) return;
      if (queue.length === 1) {
        openCapturedModal(queue[0].capture || { ...queue[0], sections: [], sectionHtmlMap: {} });
        return;
      }
      setBundling(true);
      try {
        const res = await api("POST", "/api/explorer/bundle", {
          title: (queue[0].title || "Çok Sayfalı Site").slice(0, 72),
          mobileConvert: device === "mobile",
          pages: queue.map((q) => ({ url: q.url, title: q.title, html: q.html }))
        });
        const first = queue[0];
        openCapturedModal({
          id: "bundle-" + Date.now(),
          url: first.url,
          title: first.title + " (" + queue.length + " sayfa)",
          html: res.html,
          dna: first.dna,
          sections: first.capture?.sections || [],
          sectionHtmlMap: first.capture?.sectionHtmlMap || {},
          headCss: first.capture?.headCss || "",
          localizedCount: queue.reduce((s, q) => s + (q.capture?.localizedCount || 0), 0),
          bytes: res.bytes
        }, { isMulti: true, pagesCount: queue.length, title: first.title });
      } catch (err) {
        toast?.(err.message || "Sayfalar birleştirilemedi.");
      } finally {
        setBundling(false);
      }
    }

    // Modal önizlemesinde anlık HTML (birebir / seçili bölümler / tasarım sistemi + canlı renk & mobil adaptasyon)
    const previewHtml = useMemo(() => {
      const cap = captureModal?.capture;
      if (!cap) return "";
      if (capMode === "sections" && capSections.length && cap.sectionHtmlMap) {
        const picked = capSections.map((id) => cap.sectionHtmlMap[id] || "").filter(Boolean).join("\n");
        if (picked) {
          const doc = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${projTitle || cap.title}</title>${cap.headCss || ""}</head><body>${picked}</body></html>`;
          return applyQuickOverrides(doc, capColors, capMobileConvert);
        }
      }
      if (capMode === "design-system" && cap.dna) {
        const r = { ...(cap.dna.palette?.roles || {}), ...capColors };
        const font = cap.dna.typography?.fonts?.[0]?.name || "Inter";
        const rad = cap.dna.styles?.avgRadius || 12;
        const fl = (cap.dna.typography?.fontLinks || []).slice(0, 2).map((u) => `<link rel="stylesheet" href="${u}">`).join("");
        const sw = (cap.dna.palette?.colors || []).slice(0, 8).map((c) => `<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:99px;border:1px solid rgba(128,128,128,.24);font-size:12px"><i style="width:14px;height:14px;border-radius:50%;background:${c.hex};display:inline-block"></i>${c.hex}</span>`).join("");
        return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${projTitle || cap.title}</title>${fl}<style>:root{--renk-ana:${r.primary || "#4f8cff"};--renk-vurgu:${r.accent || r.primary || "#4f8cff"};--renk-zemin:${r.background || "#fff"};--renk-metin:${r.text || "#111"};--kose:${rad}px}*{box-sizing:border-box}body{margin:0;font-family:"${font}",system-ui,sans-serif;background:var(--renk-zemin);color:var(--renk-metin);padding:32px 20px}.w{max-width:920px;margin:0 auto;display:grid;gap:22px}h1{margin:0;font-size:clamp(28px,5vw,48px);letter-spacing:-.03em}.btn{display:inline-block;padding:12px 22px;border-radius:var(--kose);background:var(--renk-ana);color:#fff;text-decoration:none;font-weight:650}.card{padding:20px;border-radius:var(--kose);border:1px solid color-mix(in srgb,var(--renk-metin) 14%,transparent)}</style></head><body><main class="w"><div><h1>${projTitle || cap.title}</h1><p style="opacity:.75">${cap.dna.description || "Çıkarılan renk paleti ve tipografi ile başlangıç sayfası."}</p><a class="btn" href="#palet">Bu Tasarımı Geliştir</a></div><section class="card" id="palet"><h3>Renk Paleti & Yazı Tipi (${font} · ${rad}px)</h3><div style="display:flex;flex-wrap:wrap;gap:8px">${sw}</div></section></main></body></html>`;
      }
      return applyQuickOverrides(cap.html, capColors, capMobileConvert);
    }, [captureModal, capMode, capSections, capColors, capMobileConvert, projTitle]);

    async function commitToStudio(saveNow) {
      if (!captureModal?.capture) return;
      if (!consentOk) { toast?.("Devam etmek için kullanım sorumluluğunu onaylayın."); return; }
      const cap = captureModal.capture;
      const htmlDoc = previewHtml || cap.html;
      const designProfile = toDesignProfile(cap.dna, capColors);
      const title = (projTitle || cap.title || cap.dna?.host || "Web Tasarımı").trim().slice(0, 80);

      if (intent === "add-page") {
        if (!targetAppId) { toast?.("Eklemek için kayıtlı bir proje seçin."); return; }
        setSavingStudio(true);
        try {
          await onAddPageToProject?.({ appId: targetAppId, html: htmlDoc, title });
          setCaptureModal(null);
          onClose?.();
        } catch (err) {
          toast?.(err.message || "Sayfa projeye eklenemedi.");
        } finally {
          setSavingStudio(false);
        }
        return;
      }

      const defaultPrompt =
        intent === "adapt"
          ? (projGoal.trim() || `Yakalanan ${cap.dna?.host || "web"} tasarımının renk paletini, tipografisini, buton/ikon stillerini ve efektlerini koruyarak “${title}” için özgün ve tam çalışır hâle uyarla.`)
          : intent === "app"
          ? (projGoal.trim() || `Bu sayfanın görsel tasarım dilini, renk paletini ve bileşenlerini kullanarak “${title}” için çalışan etkileşimli bir uygulama oluştur.`)
          : projGoal.trim();

      setSavingStudio(true);
      try {
        await onImportToStudio?.({
          html: htmlDoc,
          title,
          kind: intent === "app" ? "app" : projKind,
          color: capColors.primary || cap.dna?.palette?.roles?.primary || "#4f8cff",
          previewDevice: capDevice === "mobile" ? "phone" : "desktop",
          designProfile,
          source: cap.dna?.host ? "web:" + cap.dna.host : undefined,
          developmentGoal: projGoal.trim() || defaultPrompt,
          templatePrompt: defaultPrompt,
          saveToAccount: saveNow && !!auth?.user
        });
        setCaptureModal(null);
        onClose?.();
      } catch (err) {
        toast?.(err.message || "Stüdyo'ya aktarılamadı.");
      } finally {
        setSavingStudio(false);
      }
    }

    function sendWebPrompt(kind) {
      const sections = Array.isArray(pageData?.sections) ? pageData.sections : [];
      const picked = selectedIdx.length ? selectedIdx.map((i) => sections[i]).filter(Boolean) : sections.slice(0, 3);
      const excerpt = picked.map((s) => `${s.heading || "Bölüm"}: ${String(s.text || "").slice(0, 400)}`).join("\n");
      const map = {
        summary: `Şu web sayfasını (${activeUrl}) kısa maddelerle özetle:\n${excerpt}`,
        design: `Şu web sayfasının (${activeUrl}) tasarım hiyerarşisini, renk/tipografi yapısını ve UX akışını analiz et:\n${excerpt}`,
        adapt: `Şu web sayfasındaki (${activeUrl}) iyi işlevleri ve düzeni mevcut projeme özgün biçimde uyarla:\n${excerpt}`
      };
      onSendPrompt?.(map[kind] || map.summary);
    }

    const sections = Array.isArray(pageData?.sections) ? pageData.sections : [];
    const capDna = captureModal?.capture?.dna || null;
    const capSecList = captureModal?.capture?.sections || [];

    const isSecondaryTab = ["templates", "workspace", "commands"].includes(tab);
    const filteredGhFiles = useMemo(() => {
      const fq = ghFileQuery.trim().toLowerCase();
      return ghTree
        .filter((item) => item.kind === "file")
        .filter((item) => !fq || item.path.toLowerCase().includes(fq))
        .slice(0, 120);
    }, [ghTree, ghFileQuery]);

    const visibleCodeFile = codeSource === "project"
      ? (projectVirtualFiles.find((f) => f.path === activeCodeFile.path) || projectVirtualFiles[0] || null)
      : (activeCodeFile.source === "github" && activeCodeFile.content ? activeCodeFile : null);

    return html`
      <aside
        class=${"ag-right-panel" + (open ? " open" : "") + (wide ? " wide" : "") + (fullscreen ? " fullscreen" : "") + (resizing ? " resizing" : "")}
        style=${{ "--ag-panel-w": width + "px" }}
        aria-label="Sihirli Çalışma ve Çıktı Paneli"
        aria-hidden=${!open}
      >
        <div class="ag-resize-handle" onPointerDown=${startResize} onDoubleClick=${() => setWide((v) => !v)} title="Genişliği sürükleyerek ayarla · çift dokunarak genişlet" aria-hidden="true"></div>

        <header class="ag-rp-head">
          <div class="ag-rp-tabs" role="tablist" aria-label="Sihirli Sağ Kutu sekmeleri">
            <button type="button" role="tab" aria-selected=${tab === "output"} onClick=${() => { setTab("output"); setMoreMenuOpen(false); }}>
              <${Icon} n="eye" s=${14}/> Çıktı
              ${!!liveOutputHtml && html`<i class="ag-rp-dot" aria-hidden="true"></i>`}
            </button>
            <button type="button" role="tab" aria-selected=${tab === "code"} onClick=${() => { setTab("code"); setMoreMenuOpen(false); }}>
              <${Icon} n="code" s=${14}/> Kod
            </button>
            <button type="button" role="tab" aria-selected=${tab === "web"} onClick=${() => { setTab("web"); setMoreMenuOpen(false); }}>
              <${Icon} n="globe" s=${14}/> Web
            </button>
            <button type="button" role="tab" aria-selected=${tab === "server"} onClick=${() => { setTab("server"); setMoreMenuOpen(false); }}>
              <${Icon} n="server" s=${14}/> Sunucu
            </button>
          </div>

          <div class="ag-rp-acts">
            <div class="ag-rp-more-wrap">
              <button
                type="button"
                class=${"ag-rp-ib" + (isSecondaryTab || moreMenuOpen ? " active" : "")}
                aria-haspopup="menu"
                aria-expanded=${moreMenuOpen}
                aria-label="Diğer Sihirli Kutu araçları"
                title="Şablonlar, Dallar ve Hızlı Eylemler"
                onClick=${() => setMoreMenuOpen((v) => !v)}
              >
                <${Icon} n="more" s=${15}/>
              </button>
              ${moreMenuOpen && html`
                <div class="ag-rp-more-menu" role="menu" aria-label="Sihirli Kutu araçları">
                  <button type="button" role="menuitem" class=${tab === "templates" ? "on" : ""} onClick=${() => { setTab("templates"); setMoreMenuOpen(false); }}>
                    <${Icon} n="layers" s=${14}/><span><b>50 Şablon Vitrini</b><small>Hazır mobil ve web tasarımları</small></span>
                  </button>
                  <button type="button" role="menuitem" class=${tab === "workspace" ? "on" : ""} onClick=${() => { setTab("workspace"); setMoreMenuOpen(false); }}>
                    <${Icon} n="branch" s=${14}/><span><b>Çalışma & Dallar</b><small>Aktif oturum, durumlar ve kısayollar</small></span>
                  </button>
                  <button type="button" role="menuitem" class=${tab === "commands" ? "on" : ""} onClick=${() => { setTab("commands"); setMoreMenuOpen(false); }}>
                    <${Icon} n="zap" s=${14}/><span><b>Hızlı Eylemler (/ · @)</b><small>Planla, incele, bağlantı ekle</small></span>
                  </button>
                  <button type="button" role="menuitem" onClick=${() => { setServerSubTab("files"); setTab("server"); setMoreMenuOpen(false); }}>
                    <${Icon} n="folder" s=${14}/><span><b>Sunucu Dosyaları</b><small>Hostinger / SSH dosya yöneticisi</small></span>
                  </button>
                  <button type="button" role="menuitem" onClick=${() => { setFullscreen((v) => !v); setMoreMenuOpen(false); }}>
                    <${Icon} n="scan" s=${14}/><span><b>${fullscreen ? "Tam ekrandan çık" : "Tam ekran görünüm"}</b><small>Sihirli Kutuyu ekrana yay</small></span>
                  </button>
                </div>
              `}
            </div>
            <button type="button" class="ag-rp-ib" title=${wide || fullscreen ? "Normal genişlik" : "Genişlet"} aria-label=${wide || fullscreen ? "Paneli daralt" : "Paneli genişlet"} onClick=${() => { if (fullscreen) setFullscreen(false); else setWide((v) => !v); }}>
              <${Icon} n="expand" s=${15}/>
            </button>
            <button type="button" class="ag-rp-ib" title="Kapat (Esc)" aria-label="Sağ paneli kapat" onClick=${() => { setFullscreen(false); onClose(); }}>
              <${Icon} n="x" s=${16}/>
            </button>
          </div>
        </header>

        <div class="ag-rp-body">
          ${tab === "output" && html`
            <div class="ag-out-wrap">
              <div class="ag-web-subbar">
                <div class="ag-web-bookmarks" role="group" aria-label="Çıktı cihaz görünümü">
                  <button type="button" class="ag-web-chip" aria-pressed=${outDevice === "desktop"} onClick=${() => setOutDevice("desktop")}><${Icon} n="monitor" s=${12}/> Web</button>
                  <button type="button" class="ag-web-chip" aria-pressed=${outDevice === "mobile"} onClick=${() => setOutDevice("mobile")}><${Icon} n="phone" s=${12}/> Mobil</button>
                  <button type="button" class="ag-web-chip" aria-label="Çıktıyı yenile" title="Yenile" onClick=${() => setOutRefresh((n) => n + 1)}><${Icon} n="refresh" s=${12}/></button>
                </div>
                <div class="ag-web-bookmarks" role="group" aria-label="Çıktı eylemleri">
                  ${liveOutputHtml && html`
                    <button type="button" class="ag-web-chip" onClick=${() => { onClose(); onOpenStudioTab?.("design"); }}>
                      <${Icon} n="palette" s=${12}/> Tasarım
                    </button>
                    <button type="button" class="ag-web-chip" onClick=${() => { onClose(); onOpenStudioTab?.("preview"); }}>
                      <${Icon} n="expand" s=${12}/> Stüdyo’da Aç
                    </button>
                  `}
                </div>
              </div>

              ${liveOutputHtml ? html`
                <div class="ag-out-stage">
                  <iframe
                    key=${outRefresh + ":" + outDevice}
                    class=${"ag-out-frame" + (outDevice === "mobile" ? " mobile" : "")}
                    title="Aktif çalışma canlı çıktı önizlemesi"
                    sandbox="allow-scripts allow-forms allow-modals allow-popups"
                    srcDoc=${liveOutputHtml}
                  ></iframe>
                </div>
              ` : html`
                <div class="ag-rp-scroll">
                  <div class="ag-reader-card">
                    <h3>Sihirli Çıktı Kutusu Hazır</h3>
                    <p>Sohbette veya Stüdyo’da bir uygulama, web sayfası ya da bileşen ürettiğinde canlı çıktısı doğrudan burada görüntülenir. İstersen hemen başlayabilirsin:</p>
                  </div>
                  <div class="ag-cmd-grid">
                    <button type="button" class="ag-cmd-item" onClick=${() => setTab("templates")}>
                      <span><b>50 Hazır Mobil & Web Şablonu</b><small>Bir şablon seçip anında canlı önizle</small></span>
                      <${Icon} n="layers" s=${15}/>
                    </button>
                    <button type="button" class="ag-cmd-item" onClick=${() => setTab("web")}>
                      <span><b>Canlı Web’den Tasarım Yakala</b><small>Herhangi bir siteyi aç, Sihirli Yakala ile al</small></span>
                      <${Icon} n="globe" s=${15}/>
                    </button>
                    <button type="button" class="ag-cmd-item" onClick=${() => { setServerSubTab("files"); setTab("server"); }}>
                      <span><b>Sunucu Dosyalarını Yönet</b><small>Hostinger, SSH veya VPS dosyalarını aç</small></span>
                      <${Icon} n="server" s=${15}/>
                    </button>
                  </div>
                </div>
              `}
            </div>
          `}

          ${tab === "code" && html`
            <div class="ag-code-wrap">
              <div class="ag-web-subbar">
                <div class="ag-web-bookmarks" role="group" aria-label="Kod kaynağı">
                  <button type="button" class="ag-web-chip" aria-pressed=${codeSource === "project"} onClick=${() => setCodeSource("project")}>
                    <${Icon} n="layout" s=${12}/> Aktif Proje
                  </button>
                  <button type="button" class="ag-web-chip" aria-pressed=${codeSource === "github"} onClick=${() => setCodeSource("github")}>
                    <${Icon} n="github" s=${12}/> GitHub Deposu
                  </button>
                </div>
                <div class="ag-web-bookmarks">
                  ${liveOutputHtml && html`
                    <button type="button" class="ag-web-chip" onClick=${() => { onClose(); onOpenStudioTab?.("code"); }}>
                      <${Icon} n="expand" s=${12}/> Tam Kod Alanı
                    </button>
                  `}
                </div>
              </div>

              ${codeSource === "github" && html`
                <form class="ag-code-repo-bar" onSubmit=${(e) => { e.preventDefault(); loadGithubTree(ghRepo, ghBranch); }}>
                  <input
                    type="text"
                    aria-label="GitHub deposu"
                    placeholder="sahip/depo (ör. nikocan/gitmapsite)"
                    value=${ghRepo}
                    onInput=${(e) => setGhRepo(e.target.value)}
                  />
                  <input
                    type="text"
                    class="branch"
                    aria-label="Dal adı"
                    placeholder="main"
                    value=${ghBranch}
                    onInput=${(e) => setGhBranch(e.target.value)}
                  />
                  <button type="submit" class="btn s" disabled=${ghTreeBusy || !ghRepo.trim()}>${ghTreeBusy ? "…" : "Yükle"}</button>
                </form>
              `}

              <div class="ag-code-split">
                <div class="ag-code-tree">
                  ${codeSource === "github" && html`
                    <input
                      type="search"
                      class="ag-code-filter"
                      aria-label="Dosya ara"
                      placeholder="Dosya ara…"
                      value=${ghFileQuery}
                      onInput=${(e) => setGhFileQuery(e.target.value)}
                    />
                  `}
                  ${codeSource === "project" ? (
                    projectVirtualFiles.length ? projectVirtualFiles.map((f) => html`
                      <button
                        key=${f.path}
                        type="button"
                        class=${"ag-code-fbtn" + (visibleCodeFile?.path === f.path ? " on" : "")}
                        onClick=${() => setActiveCodeFile({ path: f.path, content: f.content, source: "project", size: f.size })}
                      >
                        <${Icon} n="file" s=${13}/>
                        <span>${f.path}</span>
                      </button>
                    `) : html`<p class="ag-code-empty">Aktif projede henüz dosya yok.</p>`
                  ) : (
                    ghTreeBusy ? html`<p class="ag-code-empty">Depo dosyaları okunuyor…</p>`
                    : ghTreeErr ? html`<p class="ag-code-empty">${ghTreeErr}</p>`
                    : !filteredGhFiles.length ? html`<p class="ag-code-empty">${ghRepo ? "Dosya bulunamadı." : "Üstten bir GitHub deposu seç veya yaz."}</p>`
                    : filteredGhFiles.map((f) => html`
                      <button
                        key=${f.path}
                        type="button"
                        class=${"ag-code-fbtn" + (visibleCodeFile?.path === f.path ? " on" : "")}
                        onClick=${() => openGithubFile(f.path)}
                      >
                        <${Icon} n="file" s=${13}/>
                        <span title=${f.path}>${f.path}</span>
                      </button>
                    `)
                  )}
                </div>

                <div class="ag-code-view">
                  ${ghFileBusy ? html`<p class="ag-code-empty">Dosya açılıyor…</p>` : visibleCodeFile ? html`
                    <div class="ag-code-vhead">
                      <code title=${visibleCodeFile.path}>${visibleCodeFile.path}</code>
                      <div class="ag-web-bookmarks">
                        <button type="button" class="ag-web-chip" onClick=${() => doCopy(visibleCodeFile.content || "", "Kod kopyalandı")}>
                          <${Icon} n="copy" s=${11}/> Kopyala
                        </button>
                        <button type="button" class="ag-web-chip" onClick=${() => setQuickCmd(`${visibleCodeFile.path} dosyasını incele ve geliştir: `)}>
                          <${Icon} n="sparkles" s=${11}/> Ajanla Düzenle
                        </button>
                      </div>
                    </div>
                    <pre class="ag-code-pre"><code>${String(visibleCodeFile.content || "").slice(0, 60000)}</code></pre>
                  ` : html`
                    <p class="ag-code-empty">İncelemek için soldan bir dosya seç.</p>
                  `}
                </div>
              </div>
            </div>
          `}

          ${tab === "web" && html`
            <form class="ag-web-bar" onSubmit=${(e) => { e.preventDefault(); loadPage(typedUrl); }}>
              <button type="button" class="ag-rp-ib" disabled=${histIdx <= 0} aria-label="Geri" title="Geri" onClick=${() => navHistory(-1)}><${Icon} n="arrowLeft" s=${14}/></button>
              <button type="button" class="ag-rp-ib" disabled=${histIdx < 0 || histIdx >= history.length - 1} aria-label="İleri" title="İleri" onClick=${() => navHistory(1)}><${Icon} n="arrowRight" s=${14}/></button>
              <div class="ag-web-url">
                <${Icon} n="globe" s=${13}/>
                <input
                  type="url"
                  aria-label="Web adresi"
                  placeholder="https://... bir web sitesi aç"
                  value=${typedUrl}
                  onInput=${(e) => setTypedUrl(e.target.value)}
                />
              </div>
              <button type="submit" class="btn s" disabled=${busy}>${busy ? "…" : "Aç"}</button>
            </form>

            <div class="ag-web-subbar">
              <div class="ag-web-bookmarks" role="group" aria-label="Hızlı yer imleri">
                ${BOOKMARKS.map((b) => html`
                  <button key=${b.url} type="button" class="ag-web-chip" onClick=${() => loadPage(b.url)}>${b.label}</button>
                `)}
              </div>
              <div class="ag-web-bookmarks" role="group" aria-label="Görüntüleme modu">
                <button type="button" class="ag-web-chip" aria-pressed=${viewMode === "live"} onClick=${() => { setViewMode("live"); if (activeUrl) loadPage(activeUrl, false, "live"); }}>Canlı Ekran</button>
                <button type="button" class="ag-web-chip" aria-pressed=${viewMode === "reader"} onClick=${() => { setViewMode("reader"); if (activeUrl) loadPage(activeUrl, false, "reader"); }}>Metin</button>
                <button type="button" class="ag-web-chip" aria-pressed=${viewMode === "embed"} onClick=${() => setViewMode("embed")}>Doğrudan</button>
              </div>
            </div>

            ${(viewMode === "live" || viewMode === "embed") && html`
              <div class="ag-live-toolbar">
                <div class="ag-live-meta">
                  <div class="ag-web-bookmarks" role="group" aria-label="Cihaz görünümü">
                    <button type="button" class="ag-web-chip" aria-pressed=${device === "desktop"} aria-label="Masaüstü görünümü" title="Masaüstü görünümü" onClick=${() => { setDevice("desktop"); if (activeUrl && viewMode === "live") loadPage(activeUrl, false, "live", "desktop"); }}>
                      <${Icon} n="monitor" s=${12}/> Web
                    </button>
                    <button type="button" class="ag-web-chip" aria-pressed=${device === "mobile"} aria-label="Mobil görünümü" title="Mobil görünümü" onClick=${() => { setDevice("mobile"); if (activeUrl && viewMode === "live") loadPage(activeUrl, false, "live", "mobile"); }}>
                      <${Icon} n="phone" s=${12}/> Mobil
                    </button>
                  </div>
                  ${liveMobileInfo && html`
                    <span class=${"ag-live-badge " + ((liveMobileInfo.mobileReady || (liveMobileInfo.hasViewportMeta && !liveMobileInfo.overflowX)) ? "ok" : "warn")}>
                      ${(liveMobileInfo.mobileReady || (liveMobileInfo.hasViewportMeta && !liveMobileInfo.overflowX)) ? "Mobil hazır" : "Masaüstü"}
                    </span>
                  `}
                </div>
                <div class="ag-web-bookmarks" role="group" aria-label="Sihirli yakalama eylemleri">
                  <button
                    type="button"
                    class="ag-web-chip"
                    disabled=${capturing || !activeUrl}
                    title="Bu sayfayı sıralı yakalama kuyruğuna ekle"
                    aria-label="Bu sayfayı sıraya ekle"
                    onClick=${() => magicCapture({ addToQueueOnly: true })}
                  >
                    <${Icon} n="plus" s=${12}/> Sıraya ekle
                  </button>
                  <button
                    type="button"
                    class="ag-magic-btn"
                    data-active=${capturing}
                    disabled=${capturing || !activeUrl}
                    aria-busy=${capturing}
                    aria-label="Sihirli ışıkla bu sayfayı yakala ve Stüdyo'ya hazırla"
                    title="Sihirli ışıkla yakala: renk paleti, stiller, efekt, script ve ikonlarıyla al"
                    onPointerEnter=${() => setMagicHover(true)}
                    onPointerLeave=${() => setMagicHover(false)}
                    onClick=${() => magicCapture({ addToQueueOnly: false })}
                  >
                    <${Icon} n="sparkles" s=${15}/>
                    <span>${capturing ? "Yakalanıyor…" : "Sihirli Yakala"}</span>
                  </button>
                </div>
              </div>
            `}

            <div class="ag-web-stage">
              ${viewMode === "live" ? html`
                <div class="ag-web-frame-wrap">
                  ${error && html`<div class="ag-reader-card" role="alert" style=${{ width: "100%", marginBottom: 8 }}><h3>Bilgi</h3><p>${error}</p></div>`}
                  ${busy && html`<div class="ag-reader-card" role="status" style=${{ width: "100%", marginBottom: 8 }}><h3>Canlı sayfa açılıyor…</h3><p>${activeUrl} stilleriyle birlikte canlı ekrana yükleniyor.</p></div>`}
                  ${livePage ? html`
                    <div class=${"ag-magic-frame" + (device === "mobile" ? " mobile" : "")} data-capturing=${capturing} data-glow=${magicHover && !capturing}>
                      <iframe
                        ref=${liveFrameRef}
                        key=${livePage.finalUrl + ":" + device}
                        class="ag-web-frame"
                        srcDoc=${livePage.html}
                        title=${"Canlı web görünümü: " + (livePage.title || livePage.finalUrl)}
                        sandbox="allow-scripts allow-forms allow-popups"
                        referrerPolicy="no-referrer"
                      ></iframe>
                      ${capturing && html`<div class="ag-magic-scan" aria-hidden="true"></div>`}
                      ${captureStep && html`<div class="ag-magic-status" role="status"><${Icon} n="sparkles" s=${14}/><span>${captureStep}</span></div>`}
                    </div>
                  ` : !busy && html`
                    <div class="ag-reader-card" style=${{ marginTop: 18, maxWidth: 440 }}>
                      <h3>Canlı Web Explorer & Sihirli Yakalama</h3>
                      <p>Yukarıya herhangi bir web adresi yazıp <b>Aç</b>'a tıkla. Sitenin canlı ekranında gezinebilir, tıkladığın alt sayfaları ister tekil ister sırayla <b>Sihirli Yakala</b> ikonuyla renk paleti, efekt, script, buton ve ikonlarıyla Stüdyo'ya alabilirsin.</p>
                    </div>
                  `}
                </div>
                ${activeUrl && html`
                  <div class="ag-web-hint">
                    <span>Canlı ekranda linklere tıklayıp gezebilir, beğendiğin sayfada ✨ <b>Sihirli Yakala</b>'ya basabilirsin.</span>
                    <a href=${activeUrl} target="_blank" rel="noopener noreferrer">Özgün site ↗</a>
                  </div>
                `}
              ` : viewMode === "embed" ? html`
                <div class="ag-web-frame-wrap">
                  ${activeUrl ? html`
                    <div class=${"ag-magic-frame" + (device === "mobile" ? " mobile" : "")} data-capturing=${capturing} data-glow=${magicHover && !capturing}>
                      <iframe
                        class="ag-web-frame"
                        src=${activeUrl}
                        title="Sağ panel doğrudan web görünümü"
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                        referrerPolicy="no-referrer"
                      ></iframe>
                      ${capturing && html`<div class="ag-magic-scan" aria-hidden="true"></div>`}
                    </div>
                  ` : html`
                    <div class="ag-reader-card" style=${{ marginTop: 24, maxWidth: 420 }}>
                      <h3>Doğrudan Gömülü Web</h3>
                      <p>Yukarıdaki adres çubuğuna bir URL yazın. Site gömülmeyi engelliyorsa <b>Canlı Ekran</b> moduna geçin.</p>
                    </div>
                  `}
                </div>
              ` : html`
                <div class="ag-reader-wrap">
                  ${error && html`<div class="ag-reader-card" role="alert"><h3>Bilgi</h3><p>${error}</p></div>`}
                  ${busy && html`<div class="ag-reader-card" role="status"><h3>Sayfa inceleniyor…</h3><p>${activeUrl} içeriği ve bileşen yapısı çıkarılıyor.</p></div>`}
                  ${!busy && !pageData && !error && html`
                    <div class="ag-reader-card">
                      <h3>Metin İnceleyici</h3>
                      <p>Bir web sayfasını açın; başlıklarını ve bölümlerini seçip doğrudan sohbete aktarın.</p>
                    </div>
                  `}
                  ${pageData && html`
                    <div class="ag-reader-card">
                      <h3>${pageData.title || activeUrl}</h3>
                      <p>${pageData.description || activeUrl}</p>
                      <div class="ag-reader-actions">
                        <button type="button" class="btn s" onClick=${() => sendWebPrompt("adapt")}>Projeme uyarla</button>
                        <button type="button" class="btn g s" onClick=${() => sendWebPrompt("design")}>Tasarımı incele</button>
                        <button type="button" class="btn g s" onClick=${() => sendWebPrompt("summary")}>Özetle</button>
                      </div>
                    </div>
                    ${sections.slice(0, 12).map((sec, idx) => {
                      const on = selectedIdx.includes(idx);
                      return html`
                        <button
                          key=${idx}
                          type="button"
                          class="ag-reader-sec"
                          aria-pressed=${on}
                          onClick=${() => setSelectedIdx((prev) => on ? prev.filter((x) => x !== idx) : [...prev, idx].slice(-6))}
                        >
                          <b>${sec.heading || "Bölüm " + (idx + 1)}</b>
                          <small>${sec.text || ""}</small>
                        </button>
                      `;
                    })}
                  `}
                </div>
              `}
            </div>

            ${queue.length > 0 && html`
              <div class="ag-queue-bar" aria-label="Sıralı yakalanan sayfalar">
                <span class="ag-live-badge">${queue.length} sayfa sırada</span>
                ${queue.map((q, i) => html`
                  <span key=${q.id} class="ag-queue-chip">
                    <span>${i + 1}. ${(q.title || q.url).slice(0, 22)}</span>
                    <button type="button" aria-label=${(q.title || "Sayfa") + " sıradan çıkar"} onClick=${() => setQueue((prev) => prev.filter((x) => x.id !== q.id))}><${Icon} n="x" s=${11}/></button>
                  </span>
                `)}
                <button type="button" class="btn s" disabled=${bundling} onClick=${bundleQueueAndOpen}>
                  <${Icon} n="layers" s=${13}/> ${bundling ? "Birleştiriliyor…" : "Stüdyo'ya Al"}
                </button>
              </div>
            `}
          `}

          ${tab === "templates" && html`
            <div class="ag-tpl-filters">
              <input
                type="search"
                class="ag-tpl-search"
                aria-label="50 şablon içinde ara"
                placeholder="Sektör, uygulama adı veya beceri ara…"
                value=${tplQuery}
                onInput=${(e) => setTplQuery(e.target.value)}
              />
              <div class="ag-web-bookmarks" role="group" aria-label="Sektör filtresi">
                ${catalog50.SECTORS.map((s) => html`
                  <button key=${s.id} type="button" class="ag-web-chip" aria-pressed=${tplSector === s.id} onClick=${() => setTplSector(s.id)}>${s.label}</button>
                `)}
              </div>
            </div>
            <div class="ag-web-stage">
              <div class="ag-tpl-grid">
                ${filteredTemplates.map((t) => html`
                  <article key=${t.id} class="ag-tpl-card">
                    <div class="ag-tpl-shot" style=${{ background: `linear-gradient(135deg, ${t.palette.bg}, ${t.palette.surface})` }}>
                      <div class="ag-tpl-phone" style=${{ background: t.palette.surface, color: t.palette.ink }}>
                        <div class="ag-tpl-top">
                          <span>${t.title.split(" ")[0]}</span>
                          <span style=${{ color: t.palette.primary }}>●</span>
                        </div>
                        <div class="ag-tpl-metric">${t.metric}</div>
                        <div class="ag-tpl-pills">
                          ${t.screens.map((sc, idx) => html`
                            <span key=${sc} style=${idx === 0 ? { background: t.palette.primary, color: "#ffffff" } : { background: t.palette.bg, color: t.palette.ink }}>${sc}</span>
                          `)}
                        </div>
                      </div>
                    </div>
                    <div class="ag-tpl-meta">
                      <div class="ag-tpl-head">
                        <b>${t.title}</b>
                        <small>${t.sectorLabel}</small>
                      </div>
                      <p class="ag-tpl-sub">${t.subtitle}</p>
                      <div class="ag-tpl-skills">
                        ${t.skills.map((sk) => html`<span key=${sk}>${sk}</span>`)}
                      </div>
                      <button type="button" class="ag-tpl-btn" onClick=${() => { onSendPrompt?.(t.prompt); onClose(); }}>Şablonu Hazırla</button>
                    </div>
                  </article>
                `)}
              </div>
            </div>
          `}

          ${tab === "workspace" && html`
            <div class="ag-rp-scroll">
              <div class="ag-reader-card">
                <div style=${{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <h3>Canlı Çalışma & Dallar</h3>
                  <span class="ag-state-pill" data-state=${context?.busy ? "running" : context?.title ? "active" : "idle"}>
                    <i class="ag-state-dot" aria-hidden="true"></i>
                    ${context?.busy ? "Çalışıyor" : context?.title ? "Aktif" : "Pasif"}
                  </span>
                </div>
                <p>Sağ panel açıkken sol ve orta çalışma alanı aktif kalır; dalları, önizlemeyi ve üretimi eşzamanlı yönetebilirsiniz.</p>
              </div>
              <table class="ag-rp-table" aria-label="Çalışma ve dal özeti">
                <tbody>
                  <tr><th>Görünüm</th><td>${context?.view || "Çalışma Alanı"}</td></tr>
                  <tr><th>Proje</th><td>${context?.title || "Yeni Taslak"}</td></tr>
                  <tr><th>Aktif Dal</th><td>${context?.branch || "main (varsayılan)"}</td></tr>
                  <tr><th>GitHub</th><td>${auth?.user?.github ? "@" + auth.user.github : "Bağlı değil"}</td></tr>
                </tbody>
              </table>
              <div class="ag-reader-actions">
                <button type="button" class="btn s" onClick=${() => { go?.("studio"); setTimeout(() => document.querySelector(".wh-branch")?.click(), 120); }}>Dalları Aç</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("studio"); }}>Stüdyo</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("baglantilar"); }}>Bağlantılar</button>
                <button type="button" class="btn g s" onClick=${() => { go?.("modeller"); }}>Modeller</button>
              </div>
              <div class="ag-reader-card">
                <h3>Durum ve İkon Anlamları</h3>
                <div class="ag-legend-grid">
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="running"><i class="ag-state-dot"></i>Çalışıyor</span><span>Canlı üretim</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="active"><i class="ag-state-dot"></i>Aktif</span><span>Açık oturum</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="done"><i class="ag-state-dot"></i>Bitti</span><span>Hazır çıktı</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="waiting"><i class="ag-state-dot"></i>Bekliyor</span><span>Onay gerek</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="failed"><i class="ag-state-dot"></i>Hata</span><span>Müdahale</span></div>
                  <div class="ag-legend-item"><span class="ag-state-pill" data-state="idle"><i class="ag-state-dot"></i>Pasif</span><span>Beklemede</span></div>
                </div>
              </div>
            </div>
          `}

          ${tab === "server" && ServerWorkspace && html`
            <div style=${{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <${ServerWorkspace}
                auth=${auth}
                openAuth=${openAuth}
                projectTitle=${context?.title || "Aktif Çalışma"}
                projectHtml=${liveOutputHtml || ""}
                initialTab=${serverSubTab}
                onSendToStudio=${(text) => { onSendPrompt?.(text); onClose(); }}
              />
            </div>
          `}

          ${tab === "commands" && html`
            <div class="ag-rp-scroll">
              <div class="ag-reader-card">
                <h3>Hızlı Eylemler (/ ve @)</h3>
                <p>Tıkladığınız eylem doğrudan aktif sohbet veya Stüdyo istemine aktarılır.</p>
              </div>
              <div class="ag-cmd-grid">
                ${QUICK_COMMANDS.map((item) => html`
                  <button
                    key=${item.cmd}
                    type="button"
                    class="ag-cmd-item"
                    onClick=${() => { onSendPrompt?.(item.text); onClose(); }}
                  >
                    <span>
                      <b>${item.title}</b>
                      <small>${item.desc}</small>
                    </span>
                    <code>${item.cmd}</code>
                  </button>
                `)}
              </div>
            </div>
          `}
        </div>

        <form class="ag-rp-composer" onSubmit=${submitQuickCmd} aria-label="Sihirli Kutu hızlı komut">
          <${Icon} n="sparkles" s=${14}/>
          <input
            type="text"
            aria-label="Bu görünüm hakkında ajana komut yaz"
            placeholder=${tab === "code" ? "Seçili dosya hakkında ajana yaz…" : tab === "server" ? "Sunucu veya dağıtım komutu yaz…" : tab === "web" ? "Bu web sayfası hakkında yaz…" : "Bu çıktı üzerinde değişiklik iste…"}
            value=${quickCmd}
            onInput=${(e) => setQuickCmd(e.target.value)}
          />
          <button type="submit" class="ag-rp-send" disabled=${!quickCmd.trim()} aria-label="Komutu ajana gönder" title="Ajana gönder">
            <${Icon} n="arrowRight" s=${14}/>
          </button>
        </form>
      </aside>

      ${captureModal && html`
        <div class="ag-cap-backdrop" role="dialog" aria-modal="true" aria-label="Yakalanan sayfa önizleme ve tasarım özellikleri" onClick=${(e) => { if (e.target === e.currentTarget) setCaptureModal(null); }}>
          <section class="ag-cap-modal">
            <header class="ag-cap-head">
              <div class="ag-cap-title">
                <${Icon} n="sparkles" s=${18}/>
                <div>
                  <b>${captureModal.capture.title || "Yakalanan Sayfa"}</b>
                  <small> · ${capDna?.host || ""}${captureModal.isMulti ? ` · ${captureModal.pagesCount} sıralı sayfa` : ""}</small>
                </div>
                <span class=${"ag-live-badge " + (capDna?.mobile?.mobileReady ? "ok" : "warn")}>
                  ${capDna?.mobile?.mobileReady ? "Mobil görünüm hazır" : "Masaüstü → Mobile çevrilebilir"}
                </span>
              </div>
              <div class="ag-web-bookmarks">
                <button type="button" class="ag-web-chip" aria-pressed=${capMode === "clone"} onClick=${() => setCapMode("clone")}>Birebir Sayfa</button>
                ${capSecList.length > 0 && html`<button type="button" class="ag-web-chip" aria-pressed=${capMode === "sections"} onClick=${() => setCapMode("sections")}>Seçili Bölümler (${capSections.length})</button>`}
                <button type="button" class="ag-web-chip" aria-pressed=${capMode === "design-system"} onClick=${() => setCapMode("design-system")}>Yalnız Tasarım Sistemi</button>
                <button type="button" class="ag-rp-ib" aria-label="Yakalama penceresini kapat" title="Kapat (Esc)" onClick=${() => setCaptureModal(null)}><${Icon} n="x" s=${16}/></button>
              </div>
            </header>

            <div class="ag-cap-body">
              <div class="ag-cap-preview-col">
                <div class="ag-cap-pv-bar">
                  <div class="ag-web-bookmarks" role="group" aria-label="Yakalanan sayfa cihaz görünümü">
                    <button type="button" class="ag-web-chip" aria-pressed=${capDevice === "mobile"} onClick=${() => setCapDevice("mobile")}><${Icon} n="phone" s=${12}/> Mobil (390px)</button>
                    <button type="button" class="ag-web-chip" aria-pressed=${capDevice === "desktop"} onClick=${() => setCapDevice("desktop")}><${Icon} n="monitor" s=${12}/> Masaüstü</button>
                  </div>
                  <label class="ag-web-chip" style=${{ cursor: "pointer" }}>
                    <input type="checkbox" aria-label="Mobil uyumluya çevir" checked=${capMobileConvert} onChange=${(e) => setCapMobileConvert(e.target.checked)}/>
                    <span>Mobil uyumluya çevir</span>
                  </label>
                </div>
                <div class="ag-cap-pv-stage">
                  <iframe
                    class=${capDevice === "mobile" ? "mobile" : ""}
                    title="Yakalanan sayfa canlı önizleme"
                    sandbox="allow-scripts allow-forms allow-modals allow-popups"
                    srcDoc=${previewHtml}
                  ></iframe>
                </div>
              </div>

              <div class="ag-cap-inspect-col">
                <nav class="ag-cap-tabs" role="tablist" aria-label="Yakalanan sayfa inceleme sekmeleri">
                  <button type="button" role="tab" aria-selected=${capTab === "use"} onClick=${() => setCapTab("use")}><${Icon} n="rocket" s=${13}/> Tasarla & Kaydet</button>
                  <button type="button" role="tab" aria-selected=${capTab === "palette"} onClick=${() => setCapTab("palette")}><${Icon} n="palette" s=${13}/> Palet & Stil</button>
                  <button type="button" role="tab" aria-selected=${capTab === "parts"} onClick=${() => setCapTab("parts")}><${Icon} n="shapes" s=${13}/> Bölüm & İkon</button>
                  <button type="button" role="tab" aria-selected=${capTab === "options"} onClick=${() => setCapTab("options")}><${Icon} n="sliders" s=${13}/> Neleri Al?</button>
                </nav>

                <div class="ag-cap-scroll">
                  ${capTab === "use" && html`
                    <div class="ag-dna-card">
                      <h4>Bu sayfa ile ne yapalım?</h4>
                      <div class="ag-intent-grid" role="group" aria-label="Kullanım amacı">
                        ${INTENTS.map((it) => html`
                          <button key=${it.id} type="button" class="ag-intent-card" aria-pressed=${intent === it.id} onClick=${() => setIntent(it.id)}>
                            <b>${it.title}</b>
                            <small>${it.desc}</small>
                          </button>
                        `)}
                      </div>
                    </div>

                    <div class="ag-dna-card">
                      <h4>Proje & Yapay Zekâ Devam Bilgileri</h4>
                      <label class="ag-cap-field">
                        <span>Proje adı</span>
                        <input type="text" aria-label="Proje adı" maxLength=${80} value=${projTitle} onInput=${(e) => setProjTitle(e.target.value)}/>
                      </label>
                      ${intent === "add-page" ? html`
                        <label class="ag-cap-field">
                          <span>Hangi kayıtlı projeye eklensin?</span>
                          <select aria-label="Hedef proje" value=${targetAppId} onChange=${(e) => setTargetAppId(e.target.value)}>
                            ${myApps.length === 0 ? html`<option value="">Önce kayıtlı bir projeniz olmalı</option>` : myApps.map((a) => html`<option key=${a.id} value=${a.id}>${a.title}</option>`)}
                          </select>
                        </label>
                      ` : html`
                        <label class="ag-cap-field">
                          <span>Hedef ürün türü</span>
                          <select aria-label="Hedef ürün türü" value=${projKind} onChange=${(e) => setProjKind(e.target.value)}>
                            <option value="site">Web sitesi</option>
                            <option value="app">Uygulama</option>
                            <option value="game">Oyun</option>
                          </select>
                        </label>
                        <label class="ag-cap-field">
                          <span>Yapay zekâ ile nasıl geliştirelim? (İsteğe bağlı)</span>
                          <textarea aria-label="Yapay zekâ geliştirme amacı" maxLength=${1200} placeholder="Ör: Bu tasarımı ve renk paletini koruyarak kendi kahve markama uyarla, menü ve sipariş formu ekle." value=${projGoal} onInput=${(e) => setProjGoal(e.target.value)}></textarea>
                        </label>
                      `}
                      <label class="ag-dna-check">
                        <input type="checkbox" aria-label="Kullanım sorumluluğu onayı" checked=${consentOk} onChange=${(e) => setConsentOk(e.target.checked)}/>
                        <span>Bu sayfadaki tasarım/içeriği kullanma veya referans alma sorumluluğunu onaylıyorum.</span>
                      </label>
                    </div>
                  `}

                  ${capTab === "palette" && capDna && html`
                    <div class="ag-dna-card">
                      <h4>Renk Rolleri (Anlık Düzenle) <button type="button" class="ag-web-chip" onClick=${() => doCopy(capDna.themeCss || "", "Tema CSS kopyalandı")}><${Icon} n="copy" s=${11}/> CSS Kopyala</button></h4>
                      <div class="ag-dna-roles">
                        ${[["primary", "Ana renk"], ["accent", "Vurgu"], ["background", "Zemin"], ["surface", "Yüzey"], ["text", "Metin"], ["muted", "Soluk"]].map(([k, lbl]) => {
                          const val = /^#[0-9a-f]{6}$/i.test(capColors[k] || "") ? capColors[k] : "#4f8cff";
                          return html`
                            <label key=${k} class="ag-dna-role">
                              <input type="color" aria-label=${lbl + " rengi"} value=${val} onInput=${(e) => setCapColors((prev) => ({ ...prev, [k]: e.target.value }))}/>
                              <span>${lbl}</span>
                              <code>${capColors[k] || "—"}</code>
                            </label>
                          `;
                        })}
                      </div>
                    </div>

                    <div class="ag-dna-card">
                      <h4>Çıkarılan Renk Paleti (${(capDna.palette?.colors || []).length})</h4>
                      <div class="ag-dna-swatches">
                        ${(capDna.palette?.colors || []).map((c) => html`
                          <button key=${c.hex} type="button" class="ag-dna-swatch" title=${c.hex + " kopyala"} onClick=${() => doCopy(c.hex, c.hex + " kopyalandı")}>
                            <i style=${{ background: c.hex }}></i>${c.hex}
                          </button>
                        `)}
                      </div>
                    </div>

                    <div class="ag-dna-card">
                      <h4>Tipografi, Köşe & Efekt Özellikleri</h4>
                      <div class="ag-dna-tags">
                        ${(capDna.typography?.fonts || []).map((f) => html`<span key=${f.name} class="ag-dna-tag">Yazı: ${f.name}</span>`)}
                        <span class="ag-dna-tag">Köşe: ${capDna.styles?.radiusProfile || "Dengeli"} (~${capDna.styles?.avgRadius || 12}px)</span>
                        ${capDna.styles?.glass && html`<span class="ag-dna-tag">Cam efekti (Blur)</span>`}
                        ${capDna.styles?.hasGrid && html`<span class="ag-dna-tag">CSS Grid</span>`}
                        ${capDna.styles?.stickyHeader && html`<span class="ag-dna-tag">Yapışkan üst menü</span>`}
                        ${(capDna.effects?.keyframes || []).slice(0, 6).map((kf) => html`<span key=${kf} class="ag-dna-tag">Animasyon: ${kf}</span>`)}
                        ${(capDna.effects?.libraries || []).map((lb) => html`<span key=${lb} class="ag-dna-tag">${lb}</span>`)}
                      </div>
                    </div>

                    ${(capDna.palette?.gradients || []).length > 0 && html`
                      <div class="ag-dna-card">
                        <h4>Gradyanlar</h4>
                        <div class="ag-dna-swatches">
                          ${capDna.palette.gradients.slice(0, 6).map((g, i) => html`
                            <button key=${i} type="button" class="ag-dna-swatch" title="Gradyanı kopyala" onClick=${() => doCopy(g, "Gradyan CSS kopyalandı")}>
                              <i style=${{ background: g }}></i>Gradyan ${i + 1}
                            </button>
                          `)}
                        </div>
                      </div>
                    `}
                  `}

                  ${capTab === "parts" && capDna && html`
                    <div class="ag-dna-card">
                      <h4>Sayfa Bölümleri (${capSecList.length})</h4>
                      <div class="ag-dna-checks">
                        ${capSecList.map((sec) => {
                          const on = capSections.includes(sec.id);
                          return html`
                            <label key=${sec.id} class="ag-dna-check">
                              <input type="checkbox" aria-label=${sec.kind + " bölümünü seç: " + sec.name} checked=${on} onChange=${() => {
                                setCapSections((prev) => on ? prev.filter((x) => x !== sec.id) : [...prev, sec.id]);
                                setCapMode("sections");
                              }}/>
                              <span><b>${sec.kind}</b> · ${sec.name}</span>
                            </label>
                          `;
                        })}
                      </div>
                    </div>

                    ${(capDna.buttons || []).length > 0 && html`
                      <div class="ag-dna-card">
                        <h4>Buton Stilleri</h4>
                        <div class="ag-dna-btns">
                          ${capDna.buttons.map((b, i) => html`
                            <span key=${i} class="ag-dna-btn-sample" style=${{ background: b.bg, color: b.color, borderRadius: b.radius, border: b.border }}>${b.label}</span>
                          `)}
                        </div>
                      </div>
                    `}

                    ${(capDna.icons || []).length > 0 && html`
                      <div class="ag-dna-card">
                        <h4>SVG İkonlar (${capDna.icons.length} · tıkla kopyala)</h4>
                        <div class="ag-dna-icons">
                          ${capDna.icons.map((ic) => html`
                            <button key=${ic.id} type="button" class="ag-dna-icon-btn" title=${ic.label + " SVG kopyala"} aria-label=${ic.label + " SVG kopyala"} onClick=${() => doCopy(ic.svg, "SVG ikon kopyalandı")} dangerouslySetInnerHTML=${{ __html: ic.svg }}></button>
                          `)}
                        </div>
                      </div>
                    `}

                    <div class="ag-dna-card">
                      <h4>Tespit Edilen Özellikler & Scriptler</h4>
                      <div class="ag-dna-tags">
                        ${(capDna.features || []).map((ft) => html`<span key=${ft} class="ag-dna-tag">${ft}</span>`)}
                        ${capDna.scripts && html`<span class="ag-dna-tag">Korunan script: ${capDna.scripts.kept}/${capDna.scripts.total}</span>`}
                        ${captureModal.capture.localizedCount > 0 && html`<span class="ag-dna-tag">Yerelleştirilen görsel: ${captureModal.capture.localizedCount}</span>`}
                      </div>
                    </div>
                  `}

                  ${capTab === "options" && html`
                    <div class="ag-dna-card">
                      <h4>İstediğin Parçaları Seçerek Al</h4>
                      <div class="ag-dna-checks">
                        ${[
                          ["includeStyles", "CSS Stilleri"],
                          ["includeFonts", "Yazı Tipleri"],
                          ["includeEffects", "Efekt & Animasyonlar"],
                          ["includeScripts", "Çalışan Scriptler"],
                          ["includeIcons", "SVG İkonlar"],
                          ["includeImages", "Görseller"],
                          ["localizeAssets", "Görselleri Yerelleştir"]
                        ].map(([k, lbl]) => html`
                          <label key=${k} class="ag-dna-check">
                            <input type="checkbox" aria-label=${lbl} checked=${!!capOpts[k]} onChange=${(e) => setCapOpts((prev) => ({ ...prev, [k]: e.target.checked }))}/>
                            <span>${lbl}</span>
                          </label>
                        `)}
                      </div>
                      <button type="button" class="btn g s" disabled=${capturing} onClick=${recaptureWithOptions}>
                        <${Icon} n="refresh" s=${13}/> ${capturing ? "Paketleniyor…" : "Bu Ayarlarla Yeniden Paketle"}
                      </button>
                    </div>
                  `}
                </div>
              </div>
            </div>

            <footer class="ag-cap-foot">
              <div class="ag-web-bookmarks">
                ${!captureModal.isMulti && html`
                  <button type="button" class="btn g s" onClick=${() => {
                    const cap = captureModal.capture;
                    setQueue((prev) => {
                      const item = { id: cap.id, url: cap.url, title: cap.title || cap.dna?.host || "Sayfa", html: previewHtml || cap.html, dna: cap.dna, capture: cap };
                      return prev.some((x) => x.url === cap.url) ? prev.map((x) => x.url === cap.url ? item : x) : [...prev, item].slice(-12);
                    });
                    setCaptureModal(null);
                    toast?.("Sayfa sıraya eklendi; başka sayfalara tıklayıp devam edebilirsin");
                  }}><${Icon} n="plus" s=${13}/> Sıraya Ekle</button>
                `}
                <button type="button" class="btn g s" onClick=${() => {
                  const blob = new Blob([previewHtml || captureModal.capture.html], { type: "text/html" });
                  const u = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = u;
                  a.download = (projTitle || "sayfa").toLowerCase().replace(/[^a-z0-9-]+/g, "-") + ".html";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(u), 3000);
                }}><${Icon} n="download" s=${13}/> HTML İndir</button>
              </div>
              <div class="ag-web-bookmarks">
                ${intent !== "add-page" && html`
                  <button type="button" class="btn g s" disabled=${savingStudio} onClick=${() => commitToStudio(false)}>
                    <${Icon} n="hammer" s=${13}/> Taslak Olarak Aç
                  </button>
                `}
                <button type="button" class="btn s" disabled=${savingStudio} onClick=${() => commitToStudio(true)}>
                  <${Icon} n="save" s=${14}/>
                  ${savingStudio ? "Hazırlanıyor…" : intent === "add-page" ? "Projeye Sayfa Ekle" : auth?.user ? "Bu Tasarımı Kullan · Kaydet ve Stüdyo'ya Al" : "Bu Tasarımı Kullan · Stüdyo'ya Al"}
                </button>
              </div>
            </footer>
          </section>
        </div>
      `}
    `;
  }

  return { RightWebPanel };
};
