/* Gitmapp v9.6.0 — Birleşik Yayın, Özel Alan Adı, Hosting & Supabase Merkezi */
window.GitmappPublishCenter = function ({
  React, html, Icon, api, copyText, toast, API, getToken,
  getBusiness, STORE_CATS2, slugify2, ONB, GS,
  AppIcon, GuideLink, Assistant, RadarReview, UiDialog
}) {
  const { useState, useEffect, useRef } = React;

  const DOMAIN_STATUS_LABEL = {
    active: { text: "Aktif · Yayında", cls: "ok" },
    verifying: { text: "DNS Kısmen Hazır", cls: "warn" },
    needs_attention: { text: "DNS Kontrol Gerekli", cls: "err" },
    pending_dns: { text: "DNS Bekliyor", cls: "" }
  };

  function PublishCenter({
    app,
    initialTab = "publish",
    auth,
    health,
    toast: propToast,
    openAuth,
    onChange,
    onHtmlUpdated,
    close
  }) {
    const notify = propToast || toast || (() => {});
    const S = getBusiness ? getBusiness() : {};
    const [a, setA] = useState(app);
    const [tab, setTab] = useState(
      ["publish", "domains", "hosting", "supabase", "assistant"].includes(initialTab) ? initialTab : "publish"
    );
    const [menuOpen, setMenuOpen] = useState(false);
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState(null);

    const [hosting, setHosting] = useState(null);
    const [rs, setRs] = useState(null);
    const [rsVer, setRsVer] = useState(0);
    const [candHtml, setCandHtml] = useState(null);
    const [secExpanded, setSecExpanded] = useState(false);
    const [snapshots, setSnapshots] = useState([]);
    const [snapLabel, setSnapLabel] = useState("");
    const [restoreConfirm, setRestoreConfirm] = useState(null);
    const [runtimeBusy, setRuntimeBusy] = useState(false);
    const [runtimeRes, setRuntimeRes] = useState(null);

    // Yayın / SEO form durumu
    const [slug, setSlug] = useState(app.slug || slugify2(app.title));
    const [seoTitle, setSeoTitle] = useState(app.title || "");
    const [seoDesc, setSeoDesc] = useState(app.description || "");
    const [cat, setCat] = useState(app.category || "diger");
    const [price, setPrice] = useState(app.price || 0);
    const [listedOnPublish, setListedOnPublish] = useState(!!(app.listed ?? GS?.listed));

    // Özel alan adı + Hostinger alan adı arama durumu
    const [newDomain, setNewDomain] = useState("");
    const [confirmDnsId, setConfirmDnsId] = useState("");
    const [domQuery, setDomQuery] = useState(slugify2(app.title).replace(/-/g, ""));
    const [domResults, setDomResults] = useState(null);

    // Hostinger VPS + SSE deploy durumu
    const [vpsIp, setVpsIp] = useState("");
    const [agentUrl, setAgentUrl] = useState("");
    const [webhookSecret, setWebhookSecret] = useState("");
    const [secretSet, setSecretSet] = useState(false);
    const [vpsDomain, setVpsDomain] = useState(app.suggestedDomain || "");
    const [extraEnv, setExtraEnv] = useState("");
    const [deploying, setDeploying] = useState(false);
    const [vpsSteps, setVpsSteps] = useState([
      { n: 1, state: "idle", title: "Adım 1: GitHub Repo Oluşturuldu", detail: "Proje kodları GitHub deposuna gönderilir" },
      { n: 2, state: "idle", title: "Adım 2: Docker Build Alınıyor", detail: "Hostinger VPS üzerinde imaj derlenir ve konteyner başlatılır" },
      { n: 3, state: "idle", title: "Adım 3: SSL Sertifikası ve Domain Aktif", detail: "Caddy ters vekil + otomatik Let's Encrypt HTTPS bağlanır" }
    ]);
    const [vpsLogs, setVpsLogs] = useState([]);
    const [vpsLiveUrl, setVpsLiveUrl] = useState("");
    const [vpsRepoUrl, setVpsRepoUrl] = useState(app.github_repo || "");
    const [copiedScript, setCopiedScript] = useState(false);
    const vpsLogRef = useRef(null);

    // Supabase Backend durumu
    const [backendMode, setBackendMode] = useState("gitmapp_cloud");
    const [supabaseProjects, setSupabaseProjects] = useState([]);
    const [supabaseSelectedRef, setSupabaseSelectedRef] = useState("");
    const [supabaseUrl, setSupabaseUrl] = useState("");
    const [supabaseName, setSupabaseName] = useState("");
    const [supabaseAnonKey, setSupabaseAnonKey] = useState("");
    const [supabaseServiceKey, setSupabaseServiceKey] = useState("");
    const [supabaseAnonSet, setSupabaseAnonSet] = useState(false);
    const [supabaseTestResult, setSupabaseTestResult] = useState(null);
    const [injectIntoHtml, setInjectIntoHtml] = useState(true);
    const supabaseAbortRef = useRef(null);

    const [ghState, setGhState] = useState(app.github_repo ? { repo: app.github_repo, pages_url: app.pages_url } : null);

    const tabRefs = useRef([]);
    const TABS = [
      { id: "publish", label: "Yayınla", icon: "rocket" },
      { id: "domains", label: "Alan Adları", icon: "globe", count: hosting?.domains?.length || 0 },
      { id: "hosting", label: "Hosting & VPS", icon: "server" },
      { id: "supabase", label: "Supabase", icon: "database" },
      { id: "assistant", label: "Asistan", icon: "bot" }
    ];

    function onTabKeyDown(e, idx) {
      let next = -1;
      if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = TABS.length - 1;
      if (next >= 0) {
        e.preventDefault();
        setTab(TABS[next].id);
        tabRefs.current[next]?.focus();
      }
    }

    function upd(nextApp) {
      setA(nextApp);
      onChange?.(nextApp);
    }

    async function loadHostingSnapshot() {
      if (!auth?.user || !a?.id) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/hosting`);
        setHosting(j);
        if (j?.app) {
          if (j.app.slug) setSlug(j.app.slug);
          setSeoTitle(j.app.title || "");
          setSeoDesc(j.app.description || "");
          setCat(j.app.category || "diger");
          setPrice(j.app.price || 0);
        }
        if (j?.security) {
          if (j.security.status === "block") setSecExpanded(true);
          if (j.security.runtimeCheck) setRuntimeRes(j.security.runtimeCheck);
        }
        if (j?.backend) {
          setBackendMode(j.backend.mode || "gitmapp_cloud");
          if (j.backend.supabase?.url) setSupabaseUrl(j.backend.supabase.url);
          if (j.backend.supabase?.name) setSupabaseName(j.backend.supabase.name);
          if (j.backend.supabase?.hasAnon) setSupabaseAnonSet(true);
          if (j.backend.supabase?.ref) setSupabaseSelectedRef(j.backend.supabase.ref);
        }
      } catch {}
    }

    async function loadSnapshots() {
      if (!auth?.user || !a?.id) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/snapshots`);
        if (Array.isArray(j?.snapshots)) setSnapshots(j.snapshots);
      } catch {}
    }

    useEffect(() => {
      if (!a?.id || !auth?.user) return;
      let alive = true;
      loadHostingSnapshot();
      api("GET", `/api/apps/${encodeURIComponent(a.id)}/releases`).then((j) => {
        if (alive) setRs(j);
      }).catch(() => {});
      api("GET", `/api/apps/${encodeURIComponent(a.id)}/snapshots`).then((j) => {
        if (alive && Array.isArray(j?.snapshots)) setSnapshots(j.snapshots);
      }).catch(() => {});
      api("GET", `/api/deploy/hostinger/config?appId=${encodeURIComponent(a.id)}`).then((j) => {
        if (!alive || !j?.config) return;
        const c = j.config;
        if (c.vpsIp) setVpsIp(c.vpsIp);
        if (c.agentUrl) setAgentUrl(c.agentUrl);
        if (c.secretSet) setSecretSet(true);
        if (c.domain && !vpsDomain) setVpsDomain(c.domain);
        if (c.lastUrl && c.lastStatus === "ok") setVpsLiveUrl(c.lastUrl);
        if (c.supabaseUrl && !supabaseUrl) setSupabaseUrl(c.supabaseUrl);
      }).catch(() => {});
      return () => { alive = false; };
    }, [a?.id, auth?.user?.id, rsVer]);

    useEffect(() => {
      if (!auth?.user?.id) return;
      const ctl = new AbortController();
      api("GET", "/api/dot/supabase", null, ctl.signal).then((state) => {
        if (state?.configured && state?.connected) {
          return api("GET", "/api/dot/supabase/projects", null, ctl.signal);
        }
      }).then((res) => {
        if (res?.projects && !ctl.signal.aborted) setSupabaseProjects(res.projects);
      }).catch(() => {});
      return () => { ctl.abort(); supabaseAbortRef.current?.abort(); };
    }, [auth?.user?.id]);

    useEffect(() => {
      if (vpsLogRef.current) vpsLogRef.current.scrollTop = vpsLogRef.current.scrollHeight;
    }, [vpsLogs]);

    async function run(key, fn) {
      if (busy) return;
      setBusy(key);
      setNotice(null);
      try {
        await fn();
      } catch (e) {
        setNotice({ error: true, text: e?.message || "İşlem tamamlanamadı." });
      } finally {
        setBusy("");
      }
    }

    async function copy(text, msg) {
      try {
        if (copyText) { await copyText(text, msg); }
        else { await navigator.clipboard.writeText(text); notify(msg); }
      } catch {
        notify("Panoya kopyalanamadı");
      }
    }

    const radarHold = !!a.meta?.radarOrigin && !a.review;
    const security = hosting?.security;
    const primaryDomain = hosting?.app?.customDomain || a.custom_domain || "";
    const livePrimaryUrl = primaryDomain ? `https://${primaryDomain}` : (a.url || null);

    const publishApp = () => run("pub", async () => {
      if (!auth?.user) { openAuth?.("Yayınlamak için giriş yap."); return; }
      const targetSlug = slugify2(slug || a.title);
      if (seoTitle.trim() !== (a.title || "") || seoDesc.trim() !== (a.description || "") || cat !== (a.category || "diger")) {
        await api("PUT", `/api/apps/${a.id}/seo`, {
          title: seoTitle.trim() || a.title,
          description: seoDesc.trim(),
          category: cat,
          price: +price || 0,
          listed: a.status === "published" ? a.listed : listedOnPublish
        });
      }
      const j = await api("POST", `/api/apps/${a.id}/publish`, {
        slug: targetSlug,
        listed: a.status === "published" || a.published_at ? a.listed : listedOnPublish,
        price: +price || 0,
        ...(rs?.candidate?.hash ? { hash: rs.candidate.hash } : {})
      });
      ONB?.mark?.("yayin");
      upd({ ...a, ...j.app });
      setCandHtml(null);
      setRsVer((v) => v + 1);
      setNotice({
        text: j.release?.same
          ? "Yayındaki sürüm zaten güncel."
          : "Uygulama yayınlandı" + (j.release?.id ? ` · yayın #${j.release.id}` : "")
      });
    });

    const saveSeoOnly = (e) => {
      e?.preventDefault();
      return run("seo", async () => {
        const j = await api("PUT", `/api/apps/${a.id}/seo`, {
          title: seoTitle.trim() || a.title,
          description: seoDesc.trim(),
          category: cat,
          price: +price || 0,
          listed: listedOnPublish,
          slug: slugify2(slug || a.title)
        });
        upd({ ...a, ...j.app });
        setNotice({ text: "Adres ve SEO bilgileri kaydedildi." });
        await loadHostingSnapshot();
      });
    };

    const unpublishApp = () => run("unpub", async () => {
      setMenuOpen(false);
      await api("POST", `/api/apps/${a.id}/unpublish`);
      upd({ ...a, status: "draft", listed: false, url: null });
      setRsVer((v) => v + 1);
      setNotice({ text: "Uygulama yayından kaldırıldı (taslak moduna alındı)." });
    });

    const restoreRelease = (id) => run("rs" + id, async () => {
      await api("POST", `/api/apps/${a.id}/releases/${id}/restore`);
      setRsVer((v) => v + 1);
      setNotice({ text: `Yayın #${id} geri yüklendi.` });
    });

    const applyShieldFixes = (fixIds = ["all"]) => run("shieldfix", async () => {
      const j = await api("POST", `/api/apps/${a.id}/shield/fix`, { fixIds });
      if (j?.changed && typeof j.html === "string") {
        upd({ ...a, html: j.html });
        onHtmlUpdated?.(a.id, j.html);
        window.dispatchEvent(new CustomEvent("gm:app-html-updated", { detail: { appId: a.id, html: j.html } }));
        setCandHtml(null);
      }
      await loadHostingSnapshot();
      setRsVer((v) => v + 1);
      setNotice({
        text: j?.changed
          ? `Güvenli iyileştirmeler ücretsiz uygulandı (${(j.applied || []).join(", ")}). Değişiklik öncesi otomatik yedek alındı.`
          : "Uygulanabilir ek otomatik düzeltme bulunamadı."
      });
    });

    const runRuntimeCheck = async () => {
      if (runtimeBusy || busy) return;
      setRuntimeBusy(true);
      setNotice(null);
      try {
        const j = await api("POST", `/api/apps/${a.id}/shield/runtime`);
        if (j?.runtimeCheck) setRuntimeRes(j.runtimeCheck);
        if (j?.security) setHosting((prev) => prev ? { ...prev, security: j.security } : prev);
        const rc = j?.runtimeCheck;
        if (rc?.skipped) {
          setNotice({ text: "Sunucuda Chromium bulunamadı; tarayıcı testi atlandı." });
        } else if (rc?.passed) {
          setNotice({ text: `Tarayıcı testi geçti (${rc.durationMs || 0} ms) — kritik JS hatası veya boş ekran yok.` });
        } else {
          setNotice({ error: true, text: `Tarayıcı testi ${(rc?.issues || []).length} sorun yakaladı. Ayrıntıları incele.` });
        }
      } catch (e) {
        setNotice({ error: true, text: e?.message || "Tarayıcı testi çalıştırılamadı." });
      } finally {
        setRuntimeBusy(false);
      }
    };

    const createSnapshot = (e) => {
      e?.preventDefault();
      return run("snapnew", async () => {
        const label = snapLabel.trim() || "Manuel yedek";
        const j = await api("POST", `/api/apps/${a.id}/snapshots`, { label });
        setSnapLabel("");
        await loadSnapshots();
        setNotice({ text: `Anlık görüntü #${j?.snapshot?.id || ""} kaydedildi (Kod + GitmappDB).` });
      });
    };

    const executeSnapshotRestore = (snapId, restoreData) => run("snaprs:" + snapId, async () => {
      const j = await api("POST", `/api/apps/${a.id}/snapshots/${snapId}/restore`, {
        restoreCode: true,
        restoreData: !!restoreData
      });
      setRestoreConfirm(null);
      if (typeof j?.html === "string") {
        upd({ ...a, html: j.html });
        onHtmlUpdated?.(a.id, j.html);
        window.dispatchEvent(new CustomEvent("gm:app-html-updated", { detail: { appId: a.id, html: j.html } }));
        setCandHtml(null);
      }
      await loadHostingSnapshot();
      await loadSnapshots();
      setRsVer((v) => v + 1);
      setNotice({
        text: restoreData
          ? `Anlık görüntü #${snapId} (Kod + ${j?.restored?.recordsCount || 0} kayıt, ${j?.restored?.kvCount || 0} anahtar) geri yüklendi. Önceki durum #${j?.safetySnapshotId || ""} olarak yedeklendi.`
          : `Anlık görüntü #${snapId} kodu geri yüklendi. Önceki durum #${j?.safetySnapshotId || ""} olarak yedeklendi.`
      });
    });

    const toggleCandidatePreview = async () => {
      if (candHtml) { setCandHtml(null); return; }
      try {
        const j = await api("GET", `/api/apps/${a.id}`);
        setCandHtml(j.app.html);
      } catch (e) { notify(e.message); }
    };

    const approveRadar = (body) => run("review", async () => {
      const j = await api("POST", `/api/admin/radar-review/${a.id}`, body);
      upd({ ...a, ...j.app });
      setNotice({ text: "Yayın incelemesi onaylandı." });
    });

    // Özel Alan Adı Eylemleri
    const addCustomDomain = (e) => {
      e.preventDefault();
      if (!newDomain.trim()) return;
      return run("adddom", async () => {
        await api("POST", `/api/apps/${a.id}/domains`, { domain: newDomain.trim() });
        setNewDomain("");
        await loadHostingSnapshot();
        setNotice({ text: "Alan adı eklendi. Aşağıdaki DNS kayıtlarını ekledikten sonra doğrula." });
      });
    };

    const verifyCustomDomain = (did) => run("ver:" + did, async () => {
      const j = await api("POST", `/api/apps/${a.id}/domains/${did}/verify`);
      await loadHostingSnapshot();
      const st = j?.domain?.status;
      setNotice({
        error: st === "needs_attention",
        text: st === "active"
          ? `${j.domain.domain} doğrulandı ve HTTPS/trafik için aktif!`
          : (j.domain?.lastError || "DNS kontrolü tamamlandı.")
      });
    });

    const setPrimaryDomain = (did) => run("pri:" + did, async () => {
      await api("PATCH", `/api/apps/${a.id}/domains/${did}`, { isPrimary: true });
      await loadHostingSnapshot();
      setNotice({ text: "Birincil alan adı güncellendi." });
    });

    const deleteCustomDomain = (did) => run("del:" + did, async () => {
      await api("DELETE", `/api/apps/${a.id}/domains/${did}`);
      await loadHostingSnapshot();
      setNotice({ text: "Alan adı projeden kaldırıldı." });
    });

    const applyHostingerDns = (did) => run("hdns:" + did, async () => {
      const j = await api("POST", `/api/apps/${a.id}/domains/${did}/hostinger-dns`, { confirm: true });
      setConfirmDnsId("");
      await loadHostingSnapshot();
      setNotice({ text: `Hostinger DNS kayıtları (${j.apex}) eklendi. Yayılmadan sonra Doğrula’ya bas.` });
    });

    const searchHostingerDomains = (e) => {
      e?.preventDefault();
      return run("chkdom", async () => {
        const j = await api("GET", `/api/domain/check?name=${encodeURIComponent(domQuery)}`);
        setDomResults(j.results || []);
      });
    };

    const requestManagedDomain = (domainName) => run("askdom", async () => {
      const id = "GM-" + Date.now().toString(36).toUpperCase();
      await api("POST", "/api/orders", {
        id,
        name: auth.user.name || auth.user.email,
        email: auth.user.email,
        brand: a.title,
        domain: domainName,
        tier: "site",
        mobile: "yok",
        hosting: "biz",
        ai: [],
        bakim: false,
        idea: `Alan adı alımı ve Gitmapp projesine bağlama: ${domainName} → ${livePrimaryUrl || "(henüz yayınlanmadı)"}`,
        type: "alan-adi",
        total: 0,
        monthly: 0
      });
      notify(`Alan adı talebin (${id}) alındı.`);
    });

    // GitHub Pages Push
    const pushToGithub = () => run("gh", async () => {
      const j = await api("POST", `/api/apps/${a.id}/github`);
      setGhState(j);
      upd({ ...a, github_repo: j.repo, pages_url: j.pages_url });
      notify("Kod GitHub’a ve GitHub Pages’e gönderildi");
    });

    const linkGithubOAuth = () => run("ghoauth", async () => {
      const j = await api("POST", "/api/auth/link");
      location.href = API + "/api/auth/oauth/github/start?link=" + encodeURIComponent(j.link);
    });

    // Supabase OAuth / Backend
    const startSupabaseOAuth = () => run("supaoauth", async () => {
      const j = await api("POST", "/api/dot/supabase/authorize");
      if (j?.url) window.open(j.url, "_blank", "noopener,noreferrer");
      notify("Açılan pencerede Supabase hesabına izin verdikten sonra yenile.");
    });

    const onSelectSupabaseOAuthProject = async (e) => {
      const ref = e.target.value;
      if (!ref) return;
      supabaseAbortRef.current?.abort();
      const ctl = new AbortController();
      supabaseAbortRef.current = ctl;
      setBusy("supapick");
      try {
        const res = await api("GET", `/api/dot/supabase/projects/${encodeURIComponent(ref)}/publishable`, null, ctl.signal);
        if (ctl.signal.aborted) return;
        const proj = supabaseProjects.find((p) => p.ref === ref);
        setSupabaseSelectedRef(ref);
        setSupabaseUrl(res.url);
        setSupabaseName(proj?.name || ref);
        setSupabaseAnonKey(res.key);
        setSupabaseAnonSet(false);
        setNotice({ text: `${proj?.name || ref} için publishable anahtar alındı.` });
      } catch (err) {
        if (!ctl.signal.aborted) setNotice({ error: true, text: err.message });
      } finally {
        if (!ctl.signal.aborted) setBusy("");
      }
    };

    const saveSupabaseBackend = (withInject = injectIntoHtml) => run("supasave", async () => {
      const body = backendMode === "gitmapp_cloud"
        ? { mode: "gitmapp_cloud" }
        : {
            mode: "supabase",
            supabaseUrl: supabaseUrl.trim(),
            supabaseName: supabaseName.trim(),
            anonKey: supabaseAnonKey.trim(),
            injectIntoHtml: !!withInject
          };
      const j = await api("PUT", `/api/apps/${a.id}/backend`, body);
      if (j.injected && typeof j.html === "string") {
        upd({ ...a, html: j.html });
        onHtmlUpdated?.(a.id, j.html);
        window.dispatchEvent(new CustomEvent("gm:app-html-updated", { detail: { appId: a.id, html: j.html } }));
      }
      setNotice({
        text: j.injected
          ? "Supabase ayarları kaydedildi ve window.GM_SUPABASE uygulamana eklendi!"
          : "Backend ayarı kaydedildi."
      });
      await loadHostingSnapshot();
    });

    const testBackendConnection = () => run("supatest", async () => {
      if (backendMode === "supabase" && supabaseUrl.trim() && (supabaseAnonKey.trim() || supabaseAnonSet)) {
        await api("PUT", `/api/apps/${a.id}/backend`, {
          mode: "supabase",
          supabaseUrl: supabaseUrl.trim(),
          supabaseName: supabaseName.trim(),
          anonKey: supabaseAnonKey.trim(),
          injectIntoHtml: false
        });
      }
      const j = await api("POST", `/api/apps/${a.id}/backend/test`);
      setSupabaseTestResult(j);
      setNotice({ error: !j.ok, text: j.message });
      await loadHostingSnapshot();
    });

    // Hostinger VPS Deploy SSE
    const copyVpsScript = async () => {
      try {
        const j = await api("GET", "/api/deploy/hostinger/script");
        await copy(j.script, "setup-hostinger-vps.sh panoya kopyalandı");
        setCopiedScript(true);
        setTimeout(() => setCopiedScript(false), 2500);
      } catch (e) { notify(e.message); }
    };

    const startVpsDeploy = async (e) => {
      e.preventDefault();
      if (!auth?.user) { openAuth?.("Hostinger VPS yayını için giriş yap."); return; }
      if (deploying) return;
      const cleanIp = vpsIp.trim();
      const cleanDom = vpsDomain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!cleanIp && !agentUrl.trim()) { setNotice({ error: true, text: "Hostinger VPS IP adresi veya Agent URL gir." }); return; }
      if (!cleanDom) { setNotice({ error: true, text: "Bağlanacak alan adını gir (ör. uygulamam.com)." }); return; }
      if (!webhookSecret.trim() && !secretSet) { setNotice({ error: true, text: "Webhook Secret gir." }); return; }

      setDeploying(true);
      setNotice(null);
      setVpsLiveUrl("");
      setVpsLogs(["Yayınlama başlatılıyor..."]);
      setVpsSteps([
        { n: 1, state: "running", title: "Adım 1: GitHub Deposuna Gönderiliyor", detail: "Bağlantı kuruluyor..." },
        { n: 2, state: "idle", title: "Adım 2: Docker Build Alınıyor", detail: "Bekliyor" },
        { n: 3, state: "idle", title: "Adım 3: SSL Sertifikası ve Domain Aktif", detail: "Bekliyor" }
      ]);

      try {
        const headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
        const tok = getToken ? getToken() : "";
        if (tok) headers.Authorization = "Bearer " + tok;
        const resp = await fetch(API + "/api/deploy/hostinger", {
          method: "POST",
          headers,
          body: JSON.stringify({
            appId: a.id,
            vpsIp: cleanIp,
            agentUrl: agentUrl.trim(),
            webhookSecret: webhookSecret.trim(),
            domain: cleanDom,
            supabaseUrl: supabaseUrl.trim(),
            supabaseAnonKey: supabaseAnonKey.trim(),
            supabaseServiceKey: supabaseServiceKey.trim(),
            extraEnv: extraEnv.trim(),
            stream: true
          })
        });
        if (!resp.ok) {
          const txt = await resp.text();
          let m = txt;
          try { m = JSON.parse(txt).error || m; } catch {}
          throw new Error(m || `VPS deploy başlatılamadı (HTTP ${resp.status})`);
        }
        const reader = resp.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const parts = buf.split("\n\n");
          buf = parts.pop() || "";
          for (const chunk of parts) {
            for (const line of chunk.split("\n")) {
              if (!line.startsWith("data:")) continue;
              let ev;
              try { ev = JSON.parse(line.slice(5).trim()); } catch { continue; }
              if (ev.type === "log" && ev.line) setVpsLogs((p) => [...p.slice(-140), ev.line]);
              else if (ev.type === "step") {
                if (ev.repoUrl) setVpsRepoUrl(ev.repoUrl);
                setVpsSteps((p) => p.map((s) => s.n === ev.step ? { ...s, state: ev.status || "running", title: ev.title || s.title, detail: ev.detail || s.detail } : s));
              } else if (ev.type === "done") {
                if (ev.liveUrl) setVpsLiveUrl(ev.liveUrl);
                if (ev.repoUrl) setVpsRepoUrl(ev.repoUrl);
                setSecretSet(true);
                setWebhookSecret("");
                setVpsSteps((p) => p.map((s) => ({ ...s, state: "done" })));
                setVpsLogs((p) => [...p, "✓ Yayın tamamlandı: " + (ev.liveUrl || "https://" + cleanDom)]);
                notify("Uygulaman VPS üzerinde yayında: " + (ev.liveUrl || "https://" + cleanDom));
              } else if (ev.type === "error") {
                throw new Error(ev.error || "VPS deploy sırasında hata oluştu");
              }
            }
          }
        }
      } catch (ex) {
        const msg = ex?.message || String(ex);
        setNotice({ error: true, text: msg });
        setVpsLogs((p) => [...p, "✗ HATA: " + msg]);
        setVpsSteps((p) => p.map((s) => s.state === "running" ? { ...s, state: "error", detail: msg } : s));
      } finally {
        setDeploying(false);
      }
    };

    const fmtDate = (x) => {
      try { return new Date(x).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); }
      catch { return ""; }
    };

    return html`
      <${UiDialog} label="Yayın ve Hosting Merkezi" width="1040px" close=${() => { if (!deploying) close(); }}>
        <div class="box pc-wrap">
          <header class="pc-head">
            <${AppIcon} emoji=${a.emoji} color=${a.color} size=${48}/>
            <div class="pc-head-main">
              <div class="pc-title-row">
                <h2 class="pc-title">${a.title}</h2>
                <span class=${"pc-badge " + (a.status === "published" ? "ok" : "")}>
                  ${a.status === "published" ? (rs && !rs.same ? "Yayında (taslak güncel)" : "Yayında") : "Taslak"}
                </span>
                ${primaryDomain && html`<span class="pc-badge accent"><${Icon} n="globe" s=${11}/> ${primaryDomain}</span>`}
              </div>
              <div class="pc-sub">
                <span>${livePrimaryUrl ? livePrimaryUrl.replace(/^https?:\/\//, "") : `app.gitmapp.com/${slugify2(slug || a.title)}`}</span>
                <span>·</span>
                <span>Yayın, Alan Adı, VPS & Supabase Merkezi</span>
              </div>
            </div>
            <div class="pc-head-acts">
              ${livePrimaryUrl && html`
                <a class="btn g s" href=${livePrimaryUrl} target="_blank" rel="noopener noreferrer">
                  <${Icon} n="external" s=${14}/> Ziyaret Et
                </a>
              `}
              <${GuideLink} topic="yayin" iconOnly=${true}/>
              <button type="button" class="ib" aria-label="Diğer yayın seçenekleri" aria-expanded=${menuOpen} onClick=${() => setMenuOpen((v) => !v)}>
                <${Icon} n="more" s=${16}/>
              </button>
              <button type="button" class="ib" aria-label="Yayın merkezini kapat" disabled=${deploying} onClick=${close}>
                <${Icon} n="x" s=${16}/>
              </button>
              ${menuOpen && html`
                <div class="pc-overflow" role="menu" aria-label="Yayın seçenekleri">
                  <button type="button" role="menuitem" onClick=${() => { setMenuOpen(false); pushToGithub(); }}>
                    <${Icon} n="github" s=${14}/> GitHub’a gönder
                  </button>
                  <button type="button" role="menuitem" onClick=${() => { setMenuOpen(false); close(); dispatchEvent(new CustomEvent("gm:repo-pipeline", { detail: { tab: "delivery", repo: a.github_repo || "" } })); }}>
                    <${Icon} n="monitor" s=${14}/> Masaüstü & Kaynak Paketi
                  </button>
                  ${a.status === "published" && html`
                    <button type="button" role="menuitem" class="danger" disabled=${!!busy} onClick=${unpublishApp}>
                      <${Icon} n="trash" s=${14}/> Yayından Kaldır
                    </button>
                  `}
                </div>
              `}
            </div>
          </header>

          ${notice && html`
            <div role=${notice.error ? "alert" : "status"} class="pc-sec-bar" style=${{ borderColor: notice.error ? "#ef4444" : "#22c55e" }}>
              <span style=${{ fontSize: "13px", fontWeight: 550 }}>${notice.text}</span>
              <button type="button" class="ib sm" aria-label="Bildirimi kapat" onClick=${() => setNotice(null)}><${Icon} n="x" s=${13}/></button>
            </div>
          `}

          <div class="pc-tablist" role="tablist" aria-label="Yayınlama bölümleri">
            ${TABS.map((t, idx) => html`
              <button
                key=${t.id}
                ref=${(el) => { tabRefs.current[idx] = el; }}
                type="button"
                role="tab"
                class="pc-tab"
                aria-selected=${tab === t.id}
                tabIndex=${tab === t.id ? 0 : -1}
                onKeyDown=${(e) => onTabKeyDown(e, idx)}
                onClick=${() => setTab(t.id)}
              >
                <${Icon} n=${t.icon} s=${14}/>
                <span>${t.label}</span>
                ${t.count > 0 && html`<span class="pc-badge">${t.count}</span>`}
              </button>
            `)}
          </div>

          <div class="pc-body">
            ${tab === "publish" && html`
              ${a.meta?.radarOrigin && html`<${RadarReview} app=${a} admin=${auth?.user?.admin} busy=${busy} approve=${approveRadar}/>`}

              ${security && (() => {
                const checks = Array.isArray(security.checks) ? security.checks : [];
                const fixableChecks = checks.filter((c) => c.fixable && c.severity !== "pass");
                const rc = runtimeRes || security.runtimeCheck || null;
                const CAT_LABEL = {
                  security: "Güvenlik",
                  isolation: "İzolasyon",
                  code: "Kod",
                  seo: "SEO",
                  quality: "Özgünlük"
                };
                const shieldCls = security.status === "block" ? "is-block" : security.status === "warn" ? "is-warn" : "is-ok";
                return html`
                  <section class=${"pc-shield-card " + shieldCls} aria-label="Yayın öncesi güvenlik ve hazırlık kalkanı">
                    <div class="pc-shield-head">
                      <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span class=${"pc-badge " + (security.status === "block" ? "err" : security.status === "warn" ? "warn" : "ok")}>
                          <${Icon} n=${security.status === "block" ? "alert" : "shield"} s=${12}/>
                          ${security.status === "block" ? "Yayın Engellendi" : security.status === "warn" ? `Öneriler Var · ${security.score}/100` : `Yayına Hazır · ${security.score}/100`}
                        </span>
                        <span class="pc-help">
                          ${security.status === "block"
                            ? (checks.find((c) => c.severity === "fail")?.title || "Kritik bulgu giderilmeden yayınlanamaz.")
                            : security.status === "warn"
                              ? `${security.warnCount} öneri bulundu · Kritik engel yok`
                              : "Tüm güvenlik ve kalite kontrolleri yeşil."}
                        </span>
                      </div>
                      <div class="pc-shield-acts">
                        ${fixableChecks.length > 0 && html`
                          <button type="button" class="btn s" disabled=${!!busy || runtimeBusy} onClick=${() => applyShieldFixes(["all"])}>
                            <${Icon} n="sparkles" s=${13}/>
                            ${busy === "shieldfix" ? "Düzeltiliyor…" : `Otomatik Düzelt (${fixableChecks.length}) · Ücretsiz`}
                          </button>
                        `}
                        <button type="button" class="btn g s" disabled=${runtimeBusy || !!busy} onClick=${runRuntimeCheck}>
                          <${Icon} n="play" s=${13}/>
                          ${runtimeBusy ? "Test Ediliyor…" : "Tarayıcıda Test Et"}
                        </button>
                        <button type="button" class="btn g s" onClick=${() => setSecExpanded((v) => !v)}>
                          ${secExpanded ? "Gizle" : `Ayrıntılar (${checks.length})`}
                        </button>
                      </div>
                    </div>

                    ${rc && html`
                      <div class="pc-runtime-bar" role="status">
                        <div style=${{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span class=${"pc-badge " + (rc.skipped ? "" : rc.passed ? "ok" : "err")}>
                            <${Icon} n=${rc.skipped ? "info" : rc.passed ? "check" : "alert"} s=${11}/>
                            ${rc.skipped ? "Chromium yok · atlandı" : rc.passed ? `Tarayıcı Testi Geçti · ${rc.durationMs || 0} ms` : `Tarayıcı Testi Başarısız (${(rc.issues || []).length})`}
                          </span>
                          ${rc.stale && html`<span class="pc-badge warn">Eski test</span>`}
                          ${!rc.skipped && !rc.passed && rc.issues?.length > 0 && html`
                            <span class="pc-help">${rc.issues.slice(0, 2).map((it) => typeof it === "string" ? it : (it.message || it.type || "Hata")).join(" · ")}</span>
                          `}
                        </div>
                        ${rc.checkedAt && html`<span class="pc-help">${fmtDate(rc.checkedAt)}</span>`}
                      </div>
                    `}

                    ${secExpanded && checks.length > 0 && html`
                      <div class="pc-sec-list">
                        ${checks.map((c) => html`
                          <div key=${c.id} class="pc-sec-item">
                            <span class=${"pc-badge " + (c.severity === "fail" ? "err" : c.severity === "warn" ? "warn" : "ok")}>
                              ${c.severity === "fail" ? "Engel" : c.severity === "warn" ? "Öneri" : "Geçti"}
                            </span>
                            <div class="pc-sec-item-main">
                              <div class="pc-sec-item-top">
                                <b>${c.title}</b>
                                ${c.category && html`<span class="pc-cat-chip">${CAT_LABEL[c.category] || c.category}</span>`}
                              </div>
                              <div class="pc-help">${c.detail}</div>
                            </div>
                            ${c.fixable && c.fixAction && html`
                              <button type="button" class="btn g s" disabled=${!!busy || runtimeBusy} onClick=${() => applyShieldFixes([c.fixAction])}>
                                Düzelt
                              </button>
                            `}
                          </div>
                        `)}
                      </div>
                    `}
                  </section>
                `;
              })()}

              <div class="pc-grid-2">
                <section class="pc-card">
                  <div class="pc-card-head">
                    <h3><${Icon} n="globe" s=${15}/> Web Adresi ve Yayınla</h3>
                    ${primaryDomain && html`<button type="button" class="btn g s" onClick=${() => setTab("domains")}>Alan adlarını yönet</button>`}
                  </div>
                  <div class="pc-url-bar">
                    <span class="pc-url-prefix">https://app.gitmapp.com/</span>
                    <input class="pc-in" style=${{ flex: "1 1 130px" }} aria-label="Yayın kısa adresi" value=${slug} onInput=${(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40))}/>
                    ${livePrimaryUrl && html`
                      <button type="button" class="btn g s" onClick=${() => copy(livePrimaryUrl, "Yayın adresi kopyalandı")}>Kopyala</button>
                    `}
                  </div>
                  ${!a.url && html`
                    <label style=${{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "12.5px" }}>
                      <input type="checkbox" aria-label="Keşfet Mağazasında herkese açık listele" checked=${listedOnPublish} onChange=${(e) => setListedOnPublish(e.target.checked)}/> Keşfet Mağazası’nda herkese açık listele
                    </label>
                  `}
                  <div class="pc-actions-row">
                    <button type="button" class="btn" style=${{ flex: 1 }} disabled=${radarHold || busy === "pub" || security?.status === "block"} onClick=${publishApp}>
                      <${Icon} n="rocket" s=${14}/>
                      ${busy === "pub" ? "Yayınlanıyor…" : (a.url ? (rs?.same ? "Yeniden Yayınla" : "Değişiklikleri Yayınla") : "Şimdi Yayınla")}
                    </button>
                    <button type="button" class="btn g" onClick=${toggleCandidatePreview}>${candHtml ? "Önizlemeyi Kapat" : "Taslağı Önizle"}</button>
                    ${!primaryDomain && html`<button type="button" class="btn g" onClick=${() => setTab("domains")}>+ Alan Adı Bağla</button>`}
                  </div>
                  ${security?.status === "block" && html`
                    <p class="pc-help" style=${{ color: "#ef4444" }}>
                      Kritik güvenlik bulgusu nedeniyle yayınlama durduruldu. Yukarıdaki Kalkan ayrıntılarından gizli anahtarı kaldırıp tekrar dene.
                    </p>
                  `}
                  <p class="pc-help">
                    <${Icon} n="phone" s=${13}/> <b>Mobil Kurulum:</b> Adresi iPhone Safari’de <i>Paylaş › Ana Ekrana Ekle</i> veya Android Chrome’da <i>Uygulamayı Yükle</i> ile telefona kurabilirsin.
                  </p>
                </section>

                <section class="pc-card">
                  <div class="pc-card-head">
                    <h3><${Icon} n="star" s=${15}/> Görünüm, Keşfet & SEO</h3>
                    <span class="pc-badge">${listedOnPublish ? "Mağazada Açık" : "Yalnız Bağlantı"}</span>
                  </div>
                  <form style=${{ display: "flex", flexDirection: "column", gap: "8px" }} onSubmit=${saveSeoOnly}>
                    <div class="pc-grid-2">
                      <label class="pc-field"><b>Sayfa Başlığı (Title)</b>
                        <input class="pc-in" aria-label="Sayfa başlığı" value=${seoTitle} onInput=${(e) => setSeoTitle(e.target.value)}/>
                      </label>
                      <label class="pc-field"><b>Kategori</b>
                        <select class="pc-sel" aria-label="Mağaza kategorisi" value=${cat} onChange=${(e) => setCat(e.target.value)}>
                          ${(STORE_CATS2 || [["diger", "✨", "Diğer"]]).map(([k, , lbl]) => html`<option key=${k} value=${k}>${lbl}</option>`)}
                        </select>
                      </label>
                    </div>
                    <label class="pc-field"><b>Arama & Sosyal Paylaşım Açıklaması</b>
                      <textarea class="pc-ta" aria-label="Uygulama açıklaması" maxLength="400" placeholder="Google aramaları ve Keşfet vitrini için kısa açıklama…" value=${seoDesc} onInput=${(e) => setSeoDesc(e.target.value)}></textarea>
                    </label>
                    <div class="pc-actions-row">
                      <label style=${{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", flex: 1 }}>
                        <input type="checkbox" aria-label="Keşfette yayınla" checked=${listedOnPublish} onChange=${(e) => setListedOnPublish(e.target.checked)}/> Keşfet’te yayınla
                      </label>
                      <label style=${{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "12px" }}>
                        Fiyat <input class="pc-in" type="number" min="0" style=${{ width: "86px" }} aria-label="Fiyat (TL)" value=${price} onInput=${(e) => setPrice(e.target.value)}/> ₺
                      </label>
                      <button type="submit" class="btn g s" disabled=${busy === "seo"}>Kaydet</button>
                    </div>
                  </form>
                </section>
              </div>

              ${rs?.live && html`
                <section class="pc-card" aria-label="Canlı ve taslak sürüm karşılaştırması">
                  <div class="pc-card-head">
                    <h3><${Icon} n="history" s=${15}/> Yayın Sürümleri & Geri Alma</h3>
                    <span class=${"pc-badge " + (rs.same ? "ok" : "warn")}>
                      ${rs.same ? `Yayında #${rs.live.id} · Güncel` : "Yayınlanmamış Taslak Farkı Var"}
                    </span>
                  </div>
                  <div class="pc-grid-2">
                    <div>
                      <small class="pc-help">Ziyaretçinin Gördüğü Sürüm</small>
                      <div style=${{ fontWeight: 650, fontSize: "13.5px" }}>Yayın #${rs.live.id} · ${fmtDate(rs.live.created)}</div>
                      ${rs.live.note && html`<div class="pc-help">${rs.live.note}</div>`}
                    </div>
                    <div>
                      <small class="pc-help">Geliştirilen Son Taslak</small>
                      <div style=${{ fontWeight: 650, fontSize: "13.5px" }}>
                        ${rs.same ? "Canlıyla birebir aynı" : `${(rs.candidate.size / 1024).toFixed(1)} KB · ${(rs.candidate.hash || "").slice(0, 7)}`}
                      </div>
                      ${!rs.same && rs.diff && html`
                        <div class="pc-help">+${rs.diff.added} satır eklendi · -${rs.diff.removed} satır kaldırıldı</div>
                      `}
                    </div>
                  </div>
                  ${candHtml && html`
                    <iframe class="rel-pv" title="Yayın adayı önizlemesi" sandbox="allow-scripts allow-forms" srcdoc=${candHtml}></iframe>
                  `}
                  ${rs.history?.length > 1 && html`
                    <details class="rel-hist">
                      <summary>Yayın geçmişi ve geri alma (${rs.history.length})</summary>
                      ${rs.history.map((h) => html`
                        <div class="rel-h" key=${h.id}>
                          <span><b>#${h.id}</b> ${fmtDate(h.created)}${h.note ? " · " + h.note : ""}</span>
                          ${h.id === rs.live.id ? html`<em>yayında</em>`
                          : html`<button type="button" class="btn g s" disabled=${!!busy} onClick=${() => restoreRelease(h.id)}>Bu Sürüme Dön</button>`}
                        </div>
                      `)}
                    </details>
                  `}
                </section>
              `}

              <section class="pc-card" aria-label="Anlık görüntüler ve kod/veri geri alma">
                <div class="pc-card-head">
                  <h3><${Icon} n="database" s=${15}/> Anlık Görüntüler (Kod + Veri Geri Alma)</h3>
                  <span class="pc-badge">${snapshots.length} kayıt</span>
                </div>
                <p class="pc-help">Her yayında, otomatik düzeltmede ve geri alma öncesinde kodun ve <code>GitmappDB</code> verilerinin yedeği alınır. İstediğin an yalnız kodu veya kod ile veriyi birlikte geri yükleyebilirsin.</p>
                <form class="pc-snap-form" onSubmit=${createSnapshot}>
                  <input class="pc-in" style=${{ flex: "1 1 210px" }} aria-label="Anlık görüntü notu" maxLength="100" placeholder="ör. Ödeme akışı öncesi yedek" value=${snapLabel} onInput=${(e) => setSnapLabel(e.target.value)}/>
                  <button type="submit" class="btn g s" disabled=${!!busy}>
                    ${busy === "snapnew" ? "Kaydediliyor…" : "Anlık Görüntü Al (Kod + Veri)"}
                  </button>
                </form>
                ${snapshots.length === 0 ? html`
                  <div class="pc-help">Henüz anlık görüntü yok. Yukarıdan ilk yedeğini alabilir ya da yayınlayarak otomatik yedek oluşturabilirsin.</div>
                ` : html`
                  <div class="pc-snap-list">
                    ${snapshots.slice(0, 10).map((s) => {
                      const KIND_META = {
                        publish: { label: "Yayın", cls: "accent" },
                        manual: { label: "Yedek", cls: "ok" },
                        pre_fix: { label: "Düzeltme Öncesi", cls: "warn" },
                        pre_restore: { label: "Geri Alma Öncesi", cls: "warn" }
                      };
                      const km = KIND_META[s.kind] || KIND_META.manual;
                      const canRestoreData = !!(s.kvCount > 0 || s.recordsCount > 0 || a.slug || s.slug);
                      const isConfirming = restoreConfirm && restoreConfirm.id === s.id;
                      return html`
                        <div class="pc-snap-row" key=${s.id}>
                          <div class="pc-snap-top">
                            <div class="pc-snap-meta">
                              <span class=${"pc-badge " + km.cls}>${km.label}</span>
                              <b>#${s.id}${s.label ? " · " + s.label : ""}</b>
                              <span class="pc-help">${fmtDate(s.created)}</span>
                              <span class="pc-help">${((s.htmlSize || 0) / 1024).toFixed(1)} KB · ${s.recordsCount || 0} kayıt · ${s.kvCount || 0} anahtar</span>
                            </div>
                            <div class="pc-actions-row">
                              <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => setRestoreConfirm({ id: s.id, mode: "code" })}>Kodu Geri Al</button>
                              ${canRestoreData && html`
                                <button type="button" class="btn g s" disabled=${!!busy} onClick=${() => setRestoreConfirm({ id: s.id, mode: "both" })}>Kod + Veriyi Geri Al</button>
                              `}
                            </div>
                          </div>
                          ${isConfirming && html`
                            <div class="pc-confirm-strip" role="alert">
                              <span>
                                <b>#${s.id}</b> ${restoreConfirm.mode === "both" ? "hem kod hem GitmappDB verileriyle" : "yalnız kod olarak"} geri yüklenecek. Mevcut durum otomatik yedeklenir. Onaylıyor musun?
                              </span>
                              <div class="pc-actions-row">
                                <button type="button" class="btn s" disabled=${!!busy} onClick=${() => executeSnapshotRestore(s.id, restoreConfirm.mode === "both")}>
                                  ${busy === "snaprs:" + s.id ? "Geri Yükleniyor…" : "Onayla"}
                                </button>
                                <button type="button" class="btn g s" onClick=${() => setRestoreConfirm(null)}>Vazgeç</button>
                              </div>
                            </div>
                          `}
                        </div>
                      `;
                    })}
                  </div>
                `}
              </section>
            `}

            ${tab === "domains" && html`
              <section class="pc-card">
                <div class="pc-card-head">
                  <h3><${Icon} n="globe" s=${15}/> Mevcut Alan Adını Bağla</h3>
                  <span class="pc-badge">Sunucu IP: ${hosting?.publicIp || health?.publicIp || "69.62.117.217"}</span>
                </div>
                <p class="pc-help">Hostinger, Cloudflare, GoDaddy veya herhangi bir kayıt firmasındaki alan adını doğrudan bu Gitmapp projesine yönlendir.</p>
                <form class="pc-actions-row" onSubmit=${addCustomDomain}>
                  <input class="pc-in" style=${{ flex: "1 1 220px" }} aria-label="Bağlanacak alan adı" placeholder="ör. markam.com veya app.markam.com" value=${newDomain} onInput=${(e) => setNewDomain(e.target.value)}/>
                  <button type="submit" class="btn" disabled=${!newDomain.trim() || busy === "adddom"}>
                    ${busy === "adddom" ? "Ekleniyor…" : "+ Alan Adı Ekle"}
                  </button>
                </form>

                ${(hosting?.domains || []).map((d) => {
                  const st = DOMAIN_STATUS_LABEL[d.status] || DOMAIN_STATUS_LABEL.pending_dns;
                  return html`
                    <div key=${d.id} class="pc-card" style=${{ padding: "12px", background: "var(--spectrum-panel, var(--bg))" }}>
                      <div class="pc-card-head">
                        <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <b style=${{ fontSize: "14px" }}>${d.domain}</b>
                          <span class=${"pc-badge " + st.cls}>${st.text}</span>
                          <span class=${"pc-badge " + (d.sslStatus === "ready" ? "ok" : "")}>${d.sslStatus === "ready" ? "SSL Hazır" : "SSL Bekliyor"}</span>
                          ${d.isPrimary && html`<span class="pc-badge accent">Birincil</span>`}
                        </div>
                        <div class="pc-actions-row">
                          <button type="button" class="btn s" disabled=${busy === "ver:" + d.id} onClick=${() => verifyCustomDomain(d.id)}>
                            ${busy === "ver:" + d.id ? "Denetleniyor…" : "DNS’i Doğrula"}
                          </button>
                          ${!d.isPrimary && html`
                            <button type="button" class="btn g s" disabled=${busy === "pri:" + d.id} onClick=${() => setPrimaryDomain(d.id)}>Birincil Yap</button>
                          `}
                          <button type="button" class="btn g s" aria-label=${d.domain + " alan adını kaldır"} onClick=${() => deleteCustomDomain(d.id)}>
                            <${Icon} n="trash" s=${13}/>
                          </button>
                        </div>
                      </div>

                      ${d.lastError && html`<div class="pc-help" style=${{ color: "#f59e0b" }}>${d.lastError}</div>`}

                      <table class="pc-dns-table" aria-label=${d.domain + " DNS kayıtları"}>
                        <thead><tr><th>Tür</th><th>Ad (Host)</th><th>Değer (Hedef)</th><th>Kopyala</th></tr></thead>
                        <tbody>
                          ${(d.records || []).map((rec, i) => html`
                            <tr key=${i}>
                              <td><b class="pc-mono">${rec.type}</b></td>
                              <td><code class="pc-mono">${rec.host}</code></td>
                              <td><code class="pc-mono">${rec.value}</code></td>
                              <td><button type="button" class="btn g s" onClick=${() => copy(rec.value, `${rec.type} değeri kopyalandı`)}>Kopyala</button></td>
                            </tr>
                          `)}
                        </tbody>
                      </table>

                      ${hosting?.hostingerConnected && html`
                        <div class="pc-actions-row" style=${{ justifyContent: "space-between", paddingTop: "4px" }}>
                          <span class="pc-help">Alan adın Hostinger hesabında ise DNS kayıtlarını tek tıkla gönderebilirsin.</span>
                          ${confirmDnsId === d.id ? html`
                            <div class="pc-actions-row">
                              <button type="button" class="btn s" disabled=${busy === "hdns:" + d.id} onClick=${() => applyHostingerDns(d.id)}>
                                ${busy === "hdns:" + d.id ? "Uygulanıyor…" : "Hostinger DNS’e Yazmayı Onayla"}
                              </button>
                              <button type="button" class="btn g s" onClick=${() => setConfirmDnsId("")}>Vazgeç</button>
                            </div>
                          ` : html`
                            <button type="button" class="btn g s" onClick=${() => setConfirmDnsId(d.id)}>Hostinger DNS’e Otomatik Uygula</button>
                          `}
                        </div>
                      `}
                    </div>
                  `;
                })}
              </section>

              <section class="pc-card">
                <div class="pc-card-head">
                  <h3><${Icon} n="search" s=${15}/> Yeni Alan Adı Sorgula (Hostinger)</h3>
                </div>
                <form class="pc-actions-row" onSubmit=${searchHostingerDomains}>
                  <input class="pc-in" style=${{ flex: "1 1 200px" }} aria-label="Sorgulanacak marka veya alan adı" placeholder="ör. markaniz" value=${domQuery} onInput=${(e) => setDomQuery(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}/>
                  ${health?.domain ? html`
                    <button type="submit" class="btn g" disabled=${busy === "chkdom" || domQuery.length < 2}>${busy === "chkdom" ? "Sorgulanıyor…" : "Müsaitlik Sorgula"}</button>
                  ` : html`
                    <a class="btn g" target="_blank" rel="noopener noreferrer" href=${S.hostingerRef || "https://www.hostinger.com/domain-name-search"}>Hostinger’da Ara</a>
                  `}
                </form>
                ${domResults && html`
                  <table class="pc-dns-table" aria-label="Alan adı müsaitlik sonuçları">
                    <tbody>
                      ${domResults.map((r) => html`
                        <tr key=${r.domain}>
                          <td>${r.available ? "✅" : "❌"} <b>${r.domain}</b>${r.premium ? " (premium)" : ""}</td>
                          <td style=${{ textAlign: "right" }}>
                            ${r.available ? html`
                              <div class="pc-actions-row" style=${{ justifyContent: "flex-end" }}>
                                <a class="btn g s" target="_blank" rel="noopener noreferrer" href=${S.hostingerRef || "https://www.hostinger.com/domain-name-search"}>Kendim Alayım</a>
                                <button type="button" class="btn s" disabled=${busy === "askdom"} onClick=${() => requestManagedDomain(r.domain)}>Benim Adıma Alıp Bağla</button>
                              </div>
                            ` : html`<span class="pc-help">Alınmış</span>`}
                          </td>
                        </tr>
                      `)}
                    </tbody>
                  </table>
                `}
              </section>
            `}

            ${tab === "hosting" && html`
              <div class="pc-grid-3">
                <div class=${"pc-card " + (a.status === "published" ? "is-selected" : "")}>
                  <div class="pc-card-head">
                    <h3><${Icon} n="sparkles" s=${14}/> Gitmapp Bulut</h3>
                    <span class=${"pc-badge " + (a.status === "published" ? "ok" : "")}>${a.status === "published" ? "Aktif" : "Hazır"}</span>
                  </div>
                  <p class="pc-help">Yönetilen yüksek hızlı Node.js hosting, sürüm geçmişi, özel alan adı ve yerleşik <code>GitmappDB</code> + <code>GitmappAI</code>.</p>
                  <button type="button" class="btn s" onClick=${() => setTab("publish")}>Yayın Sekmesine Geç</button>
                </div>

                <div class=${"pc-card " + (vpsLiveUrl ? "is-selected" : "")}>
                  <div class="pc-card-head">
                    <h3><${Icon} n="server" s=${14}/> Özel Hostinger VPS</h3>
                    <span class=${"pc-badge " + (vpsLiveUrl ? "ok" : "")}>${vpsLiveUrl ? "SSL Yayında" : "Docker + Caddy"}</span>
                  </div>
                  <p class="pc-help">Kendi Hostinger VPS sunucuna GitHub üzerinden Docker imajı + otomatik Caddy Let’s Encrypt HTTPS dağıtımı.</p>
                  <span class="pc-help">${vpsLiveUrl ? vpsLiveUrl : "Aşağıdan VPS bilgilerini girip başlat"}</span>
                </div>

                <div class=${"pc-card " + (ghState?.pages_url ? "is-selected" : "")}>
                  <div class="pc-card-head">
                    <h3><${Icon} n="github" s=${14}/> GitHub Pages</h3>
                    <span class=${"pc-badge " + (ghState?.pages_url ? "ok" : "")}>${ghState?.pages_url ? "Aktif" : "Ücretsiz Statik"}</span>
                  </div>
                  <p class="pc-help">Kodu doğrudan kendi GitHub depona gönder ve ücretsiz <code>github.io</code> sayfasında barındır.</p>
                  ${auth?.user?.github ? html`
                    <button type="button" class="btn s" disabled=${radarHold || busy === "gh"} onClick=${pushToGithub}>
                      ${busy === "gh" ? "Gönderiliyor…" : (ghState ? "GitHub Pages’i Güncelle" : "GitHub’a Gönder")}
                    </button>
                  ` : health?.github ? html`
                    <button type="button" class="btn g s" disabled=${busy === "ghoauth"} onClick=${linkGithubOAuth}>GitHub ile Bağlan</button>
                  ` : html`<span class="pc-help">Sağdaki GitHub panelinden bağla.</span>`}
                  ${ghState?.pages_url && html`<a href=${ghState.pages_url} target="_blank" rel="noopener noreferrer" class="pc-help">${ghState.pages_url}</a>`}
                </div>
              </div>

              <form class="pc-card" id="pc-vps-form" onSubmit=${startVpsDeploy}>
                <div class="pc-card-head">
                  <h3><${Icon} n="server" s=${15}/> Hostinger VPS Docker + Caddy Auto-SSL Dağıtımı</h3>
                  <button type="button" class="btn g s" onClick=${copyVpsScript}><${Icon} n="copy" s=${13}/> ${copiedScript ? "Betik Kopyalandı ✓" : "VPS Kurulum Betiğini Kopyala"}</button>
                </div>
                <div class="pc-grid-2">
                  <label class="pc-field"><b>Hostinger VPS IP Adresi</b>
                    <input class="pc-in" aria-label="Hostinger VPS IP Adresi" placeholder="ör. 69.62.117.217" value=${vpsIp} onInput=${(e) => setVpsIp(e.target.value)} disabled=${deploying}/>
                  </label>
                  <label class="pc-field"><b>Bağlanacak Alan Adı</b>
                    <input class="pc-in" aria-label="VPS alan adı" placeholder="ör. uygulamam.com" value=${vpsDomain} onInput=${(e) => setVpsDomain(e.target.value)} disabled=${deploying}/>
                  </label>
                  <label class="pc-field"><b>Agent URL (isteğe bağlı)</b>
                    <input class="pc-in" aria-label="Agent URL" placeholder=${vpsIp ? "http://" + vpsIp + ":9090/deploy" : "http://VPS_IP:9090/deploy"} value=${agentUrl} onInput=${(e) => setAgentUrl(e.target.value)} disabled=${deploying}/>
                  </label>
                  <label class="pc-field"><b>Webhook Secret ${secretSet && html`<span style=${{ color: "var(--ok)" }}>· kayıtlı</span>`}</b>
                    <input class="pc-in" aria-label="Webhook Secret" type="password" autocomplete="off" placeholder=${secretSet ? "Kayıtlı sır korunuyor" : "setup-hostinger-vps.sh çıktısındaki secret"} value=${webhookSecret} onInput=${(e) => setWebhookSecret(e.target.value)} disabled=${deploying}/>
                  </label>
                </div>
                <label class="pc-field"><b>Ek Ortam Değişkenleri (.env, isteğe bağlı)</b>
                  <textarea class="pc-ta" aria-label="Ek ortam değişkenleri" rows="2" placeholder="API_KEY=...&#10;APP_MODE=production" value=${extraEnv} onInput=${(e) => setExtraEnv(e.target.value)} disabled=${deploying}></textarea>
                </label>

                <div class="pub-steps">
                  ${vpsSteps.map((s) => html`
                    <div class="pub-step" key=${s.n} data-state=${s.state}>
                      <span class="pub-step-dot">${s.state === "done" ? "✓" : s.state === "error" ? "!" : s.n}</span>
                      <div style=${{ flex: 1 }}>
                        <div style=${{ fontWeight: 600 }}>${s.title}</div>
                        <div class="pc-help">${s.detail}</div>
                      </div>
                    </div>
                  `)}
                </div>

                ${vpsLogs.length > 0 && html`<pre class="pub-log" ref=${vpsLogRef} aria-live="polite">${vpsLogs.join("\n")}</pre>`}

                ${vpsLiveUrl && html`
                  <div class="pub-live" role="status">
                    <div style=${{ fontSize: "12px", fontWeight: 600, color: "var(--ok)" }}>✓ VPS üzerinde SSL ile yayında!</div>
                    <a href=${vpsLiveUrl} target="_blank" rel="noopener noreferrer">${vpsLiveUrl}</a>
                    ${vpsRepoUrl && html`<a class="btn g s" href=${vpsRepoUrl} target="_blank" rel="noopener noreferrer">GitHub Deposu</a>`}
                  </div>
                `}

                <button type="submit" class="btn" disabled=${deploying}>
                  <${Icon} n="rocket" s=${14}/> ${deploying ? "VPS Dağıtımı Sürüyor…" : "Hostinger VPS’e Yayınlamayı Başlat"}
                </button>
              </form>
            `}

            ${tab === "supabase" && html`
              <div class="pc-grid-2">
                <div class=${"pc-card " + (backendMode === "gitmapp_cloud" ? "is-selected" : "")}>
                  <div class="pc-card-head">
                    <h3><${Icon} n="sparkles" s=${14}/> Gitmapp Yerleşik Bulut</h3>
                    <span class="pc-badge ok">Sıfır Kurulum</span>
                  </div>
                  <p class="pc-help">Harici hesap açmadan anında çalışan anahtar-değer veri deposu (<code>window.GitmappDB</code>) ve yerleşik AI köprüsü (<code>window.GitmappAI</code>).</p>
                  <div class="pc-help">
                    Kullanılan kayıt anahtarı: <b>${hosting?.backend?.gitmappDbKeys || 0} / ${hosting?.backend?.gitmappDbLimit || 200}</b>
                  </div>
                  <div class="pc-actions-row">
                    <button type="button" class=${"btn " + (backendMode === "gitmapp_cloud" ? "" : "g") + " s"} disabled=${busy === "supasave"} onClick=${() => {
                      setBackendMode("gitmapp_cloud");
                      run("supasave", async () => {
                        await api("PUT", `/api/apps/${a.id}/backend`, { mode: "gitmapp_cloud" });
                        await loadHostingSnapshot();
                        setNotice({ text: "Gitmapp Yerleşik Bulut modu etkinleştirildi." });
                      });
                    }}>
                      ${backendMode === "gitmapp_cloud" ? "Seçili Mod ✓" : "Gitmapp Bulut’a Geç"}
                    </button>
                    ${backendMode === "gitmapp_cloud" && html`
                      <button type="button" class="btn g s" disabled=${busy === "supatest"} onClick=${testBackendConnection}>Durumu Kontrol Et</button>
                    `}
                  </div>
                </div>

                <div class=${"pc-card " + (backendMode === "supabase" ? "is-selected" : "")}>
                  <div class="pc-card-head">
                    <h3><${Icon} n="database" s=${14}/> Harici Supabase Projesi</h3>
                    <span class=${"pc-badge " + (hosting?.backend?.supabase?.connected ? "ok" : "accent")}>
                      ${hosting?.backend?.supabase?.connected ? "Bağlı" : "PostgreSQL + Auth"}
                    </span>
                  </div>
                  <p class="pc-help">Tam PostgreSQL veritabanı, Kullanıcı Girişi (Auth), Dosya Depolama (Storage) ve Edge Functions için kendi Supabase projeni bağla.</p>
                  <button type="button" class=${"btn " + (backendMode === "supabase" ? "" : "g") + " s"} onClick=${() => setBackendMode("supabase")}>
                    ${backendMode === "supabase" ? "Seçili Mod ✓" : "Supabase’i Seç"}
                  </button>
                </div>
              </div>

              ${backendMode === "supabase" && html`
                <section class="pc-card">
                  <div class="pc-card-head">
                    <h3><${Icon} n="database" s=${15}/> Supabase Proje Bağlantısı</h3>
                    ${(hosting?.backend?.supabase?.oauthConfigured || health?.supabaseOAuth) && html`
                      <button type="button" class="btn g s" disabled=${busy === "supaoauth"} onClick=${startSupabaseOAuth}>Supabase ile OAuth Bağlan</button>
                    `}
                  </div>

                  ${supabaseProjects.length > 0 && html`
                    <label class="pc-field"><b>Supabase Hesabından Proje Seç</b>
                      <select class="pc-sel" aria-label="Bağlı Supabase projesi" value=${supabaseSelectedRef} onChange=${onSelectSupabaseOAuthProject} disabled=${busy === "supapick"}>
                        <option value="">OAuth ile bağlı projelerinden seç…</option>
                        ${supabaseProjects.map((p) => html`<option key=${p.ref} value=${p.ref}>${p.name} · ${p.ref}</option>`)}
                      </select>
                    </label>
                  `}

                  <div class="pc-grid-2">
                    <label class="pc-field"><b>Project URL</b>
                      <input class="pc-in" aria-label="Supabase Proje URL" placeholder="https://xxxxxxxxxxxx.supabase.co" value=${supabaseUrl} onInput=${(e) => { setSupabaseUrl(e.target.value); setSupabaseAnonSet(false); }}/>
                    </label>
                    <label class="pc-field"><b>Proje Adı (isteğe bağlı)</b>
                      <input class="pc-in" aria-label="Supabase Proje Adı" placeholder="ör. Klinik Üretim DB" value=${supabaseName} onInput=${(e) => setSupabaseName(e.target.value)}/>
                    </label>
                  </div>

                  <label class="pc-field"><b>Publishable / Anon Public Key ${supabaseAnonSet && html`<span style=${{ color: "var(--ok)" }}>· kayıtlı</span>`}</b>
                    <input class="pc-in" aria-label="Supabase Publishable veya Anon Anahtarı" type="password" autocomplete="off" placeholder=${supabaseAnonSet ? "Kayıtlı publishable anahtar kullanılacak (değiştirmek için yaz)" : "sb_publishable_… veya eyJ... (anon)"} value=${supabaseAnonKey} onInput=${(e) => setSupabaseAnonKey(e.target.value)}/>
                  </label>

                  <p class="pc-help">
                    <${Icon} n="shield" s=${13}/> <b>Güvenlik Kuralı:</b> Gitmapp istemci tarafına hiçbir zaman <code>service_role</code> / gizli anahtar yerleştirmez. Yalnız tarayıcıya güvenli <code>publishable/anon</code> anahtarı kabul edilir.
                  </p>

                  <label style=${{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "12.5px" }}>
                    <input type="checkbox" aria-label="window.GM_SUPABASE istemci köprüsünü ekle" checked=${injectIntoHtml} onChange=${(e) => setInjectIntoHtml(e.target.checked)}/> Kaydederken <code>window.GM_SUPABASE</code> istemci köprüsünü uygulama HTML’ine ekle
                  </label>

                  <div class="pc-actions-row">
                    <button type="button" class="btn" disabled=${!supabaseUrl.trim() || busy === "supasave"} onClick=${() => saveSupabaseBackend(injectIntoHtml)}>
                      ${busy === "supasave" ? "Kaydediliyor…" : (injectIntoHtml ? "Kaydet ve Uygulamaya Bağla" : "Ayarları Kaydet")}
                    </button>
                    <button type="button" class="btn g" disabled=${!supabaseUrl.trim() || busy === "supatest"} onClick=${testBackendConnection}>
                      ${busy === "supatest" ? "Test Ediliyor…" : "Bağlantıyı Test Et"}
                    </button>
                    ${supabaseTestResult && html`
                      <span class=${"pc-badge " + (supabaseTestResult.ok ? "ok" : "err")}>${supabaseTestResult.message}</span>
                    `}
                  </div>
                </section>

                ${(hosting?.backend?.supabase?.redirectUrls?.length > 0) && html`
                  <section class="pc-card">
                    <div class="pc-card-head">
                      <h3><${Icon} n="link" s=${14}/> Supabase Auth Redirect URL’leri</h3>
                      <button type="button" class="btn g s" onClick=${() => copy(hosting.backend.supabase.redirectUrls.join("\n"), "Tüm Redirect URL’ler kopyalandı")}>Tümünü Kopyala</button>
                    </div>
                    <p class="pc-help">Supabase panelinde <b>Authentication › URL Configuration › Redirect URLs</b> bölümüne bu adresleri ekle:</p>
                    <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      ${hosting.backend.supabase.redirectUrls.map((u) => html`
                        <div key=${u} class="pc-url-bar">
                          <code class="pc-mono" style=${{ flex: 1 }}>${u}</code>
                          <button type="button" class="btn g s" onClick=${() => copy(u, "Adres kopyalandı")}>Kopyala</button>
                        </div>
                      `)}
                    </div>
                  </section>
                `}

                ${hosting?.backend?.supabase?.dashboardLinks && html`
                  <section class="pc-card">
                    <div class="pc-card-head">
                      <h3><${Icon} n="external" s=${14}/> Supabase Yönetim Kısayolları</h3>
                    </div>
                    <div class="pc-links-grid">
                      ${[
                        ["Table Editor", hosting.backend.supabase.dashboardLinks.tables],
                        ["Auth Kullanıcıları", hosting.backend.supabase.dashboardLinks.auth],
                        ["SQL Editor", hosting.backend.supabase.dashboardLinks.sql],
                        ["Storage", hosting.backend.supabase.dashboardLinks.storage],
                        ["Edge Functions", hosting.backend.supabase.dashboardLinks.functions]
                      ].map(([label, href]) => html`
                        <a key=${label} class="pc-dash-link" href=${href} target="_blank" rel="noopener noreferrer">
                          <span>${label}</span>
                          <${Icon} n="external" s=${12}/>
                        </a>
                      `)}
                    </div>
                  </section>
                `}
              `}
            `}

            ${tab === "assistant" && html`
              <section class="pc-card" style=${{ minHeight: "380px" }}>
                <${Assistant} context=${{
                  uygulama: a.title,
                  yayinda: !!a.url,
                  adres: livePrimaryUrl,
                  ozelAlanAdi: primaryDomain || null,
                  github: !!ghState,
                  supabase: hosting?.backend?.mode === "supabase",
                  magazada: !!a.listed
                }}/>
              </section>
            `}
          </div>
        </div>
      </${UiDialog}>
    `;
  }

  return { PublishCenter };
};
