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
      { n: 2, state: "idle", title: "Adım 2: Docker Build Alınıyor", detail: "Hostinger VPS üzerinde imaj derlenir, sağlık kontrolünden geçip başlatılır" },
      { n: 3, state: "idle", title: "Adım 3: Caddy ve Alan Adı Yönlendirildi", detail: "Caddy ters vekil + otomatik Let's Encrypt HTTPS bağlanır" },
      { n: 4, state: "idle", title: "Adım 4: Canlı Site & TLS Doğrulaması", detail: "HTTP yanıt kodu ve SSL sertifikası gerçek istekle kontrol edilir" }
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

    // Çalışma zamanı (Chromium) & Tam Yığın (Node 22 + SQLite + Docker) durumu
    const [rtReport, setRtReport] = useState(null);
    const [rtExpanded, setRtExpanded] = useState(false);
    const [fsVerify, setFsVerify] = useState(null);
    const [fsExport, setFsExport] = useState(null);
    const [fsActivePath, setFsActivePath] = useState("Dockerfile");
    const [fsPush, setFsPush] = useState(null);
    const [vpsMode, setVpsMode] = useState("auto");

    // Faz 1+2 (v9.54.0): Çok Dosyalı Çalışma Alanı (SQLite Migration + Özel API + Test + Sandbox)
    const [wsFiles, setWsFiles] = useState([]);
    const [wsSummary, setWsSummary] = useState({ total: 0, migrations: 0, routes: 0, tests: 0, public: 0, totalBytes: 0 });
    const [wsActivePath, setWsActivePath] = useState("");
    const [wsContent, setWsContent] = useState("");
    const [wsVerify, setWsVerify] = useState(null);
    const [wsPrompt, setWsPrompt] = useState("");
    const [wsAiResult, setWsAiResult] = useState(null);

    // SaaS Faz 2: Özel Sunucu API Rotaları (/_fn/:name) & Şifreli Gizli Anahtarlar (.env)
    const [appSecrets, setAppSecrets] = useState([]);
    const [secretKeyIn, setSecretKeyIn] = useState("");
    const [secretValIn, setSecretValIn] = useState("");
    const [appRoutes, setAppRoutes] = useState([]);
    const [routeLogs, setRouteLogs] = useState([]);
    const [rtNameIn, setRtNameIn] = useState("");
    const [rtKindIn, setRtKindIn] = useState("http_proxy");
    const [rtAuthIn, setRtAuthIn] = useState("user");
    const [rtMethodIn, setRtMethodIn] = useState("POST");
    const [rtTargetIn, setRtTargetIn] = useState("");
    const [rtHeadersIn, setRtHeadersIn] = useState('{"Authorization":"Bearer {{secret.API_KEY}}"}');
    const [rtBodyTplIn, setRtBodyTplIn] = useState("");
    const [rtDbActionIn, setRtDbActionIn] = useState("webhook_ingest");
    const [rtColIn, setRtColIn] = useState("events");
    const [rtTestResult, setRtTestResult] = useState(null);

    // SaaS Faz 3: Abonelik Planları & Kota (Stripe / iyzico — window.GitmappBilling)
    const [billingPlans, setBillingPlans] = useState([]);
    const [billingWebhooks, setBillingWebhooks] = useState({ stripe: null, iyzico: null });
    const [activeSubsCount, setActiveSubsCount] = useState(0);
    const [plCodeIn, setPlCodeIn] = useState("");
    const [plNameIn, setPlNameIn] = useState("");
    const [plPriceIn, setPlPriceIn] = useState("49900");
    const [plCurrIn, setPlCurrIn] = useState("TRY");
    const [plMembersIn, setPlMembersIn] = useState("15");
    const [plRecordsIn, setPlRecordsIn] = useState("5000");
    const [plFnCallsIn, setPlFnCallsIn] = useState("2000");
    const [plStripeIdIn, setPlStripeIdIn] = useState("");
    const [plIyzicoCodeIn, setPlIyzicoCodeIn] = useState("");

    // WhatsApp Cloud API & Telegram Bot (İki Yönlü CRM Kanalı)
    const [chData, setChData] = useState(null);
    const [chConvs, setChConvs] = useState([]);
    const [chActiveConvId, setChActiveConvId] = useState("");
    const [chThread, setChThread] = useState(null);
    const [chReplyText, setChReplyText] = useState("");
    const [chDryRun, setChDryRun] = useState(true);
    const [waEnabled, setWaEnabled] = useState(false);
    const [waPhoneId, setWaPhoneId] = useState("");
    const [waVerifyTok, setWaVerifyTok] = useState("");
    const [waAppSecret, setWaAppSecret] = useState("");
    const [waAccessTok, setWaAccessTok] = useState("");
    const [waAutoDraft, setWaAutoDraft] = useState(false);
    const [waBizCtx, setWaBizCtx] = useState("");
    const [tgEnabled, setTgEnabled] = useState(false);
    const [tgBotUser, setTgBotUser] = useState("");
    const [tgBotTok, setTgBotTok] = useState("");
    const [tgWebhookSec, setTgWebhookSec] = useState("");

    // Supabase Management API otomasyonu (PAT, SQL migrasyon, RLS denetimi, Edge Functions, Secrets)
    const [sbStatus, setSbStatus] = useState(null);
    const [sbPatIn, setSbPatIn] = useState("");
    const [sbOverview, setSbOverview] = useState(null);
    const [sbMigName, setSbMigName] = useState("001_schema");
    const [sbMigSql, setSbMigSql] = useState("");
    const [sbMigRls, setSbMigRls] = useState(true);
    const [sbFnTpl, setSbFnTpl] = useState("hello-auth");
    const [sbFnSlug, setSbFnSlug] = useState("hello-auth");
    const [sbFnVerifyJwt, setSbFnVerifyJwt] = useState(true);
    const [sbFnCode, setSbFnCode] = useState("");
    const [sbFnTemplates, setSbFnTemplates] = useState([]);
    const [sbSecName, setSbSecName] = useState("");
    const [sbSecVal, setSbSecVal] = useState("");
    const [sbRlsReport, setSbRlsReport] = useState(null);

    // SaaS Faz 4: Dosya Depolama & Zamanlanmış Görevler (GitmappStorage / GitmappCron)
    const [appFiles, setAppFiles] = useState([]);
    const [storageTotalBytes, setStorageTotalBytes] = useState(0);
    const [cronJobs, setCronJobs] = useState([]);
    const [cronRuns, setCronRuns] = useState([]);
    const [cjNameIn, setCjNameIn] = useState("");
    const [cjSchedIn, setCjSchedIn] = useState("@daily");
    const [cjKindIn, setCjKindIn] = useState("db_rollup");
    const [cjTargetIn, setCjTargetIn] = useState("org_tasks");
    const [cjTarget2In, setCjTarget2In] = useState("org_daily_reports");
    const [cjDaysIn, setCjDaysIn] = useState("30");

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
        if (j?.backend) {
          setBackendMode(j.backend.mode || "gitmapp_cloud");
          if (j.backend.supabase?.url) setSupabaseUrl(j.backend.supabase.url);
          if (j.backend.supabase?.name) setSupabaseName(j.backend.supabase.name);
          if (j.backend.supabase?.hasAnon) setSupabaseAnonSet(true);
          if (j.backend.supabase?.ref) setSupabaseSelectedRef(j.backend.supabase.ref);
        }
      } catch {}
    }

    async function loadFnSecrets() {
      if (!auth?.user || !a?.id) return;
      try {
        const [sj, rj] = await Promise.all([
          api("GET", `/api/apps/${encodeURIComponent(a.id)}/secrets`),
          api("GET", `/api/apps/${encodeURIComponent(a.id)}/routes`),
        ]);
        setAppSecrets(sj?.secrets || []);
        setAppRoutes(rj?.routes || []);
        setRouteLogs(rj?.logs || []);
      } catch {}
    }

    const saveSecret = (e) => {
      e?.preventDefault?.();
      return run("sec-save", async () => {
        const key = secretKeyIn.trim().toUpperCase();
        const value = secretValIn;
        if (!key || !value) throw new Error("Anahtar adı ve değeri gerekli.");
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/secrets`, { key, value });
        setAppSecrets(j?.secrets || []);
        setSecretKeyIn("");
        setSecretValIn("");
        await loadHostingSnapshot();
        setNotice({ text: `${key} şifreli olarak kaydedildi.` });
      });
    };

    const removeSecret = (key) => run("sec-del-" + key, async () => {
      const j = await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/secrets/${encodeURIComponent(key)}`);
      setAppSecrets(j?.secrets || []);
      await loadHostingSnapshot();
      setNotice({ text: `${key} silindi.` });
    });

    const saveRoute = (e) => {
      e?.preventDefault?.();
      return run("rt-save", async () => {
        const name = rtNameIn.trim().toLowerCase();
        if (!name) throw new Error("Rota adı gerekli (ör. send-email).");
        let config = {};
        if (rtKindIn === "http_proxy") {
          let headers = {};
          if (rtHeadersIn.trim()) {
            try { headers = JSON.parse(rtHeadersIn); } catch { throw new Error("Başlıklar geçerli JSON olmalıdır."); }
          }
          let bodyTemplate;
          if (rtBodyTplIn.trim()) {
            try { bodyTemplate = JSON.parse(rtBodyTplIn); } catch { throw new Error("Gövde şablonu geçerli JSON olmalıdır."); }
          }
          config = { targetUrl: rtTargetIn.trim(), upstreamMethod: rtMethodIn, headers, ...(bodyTemplate !== undefined ? { bodyTemplate } : {}) };
        } else {
          config = rtDbActionIn === "increment_counter"
            ? { action: rtDbActionIn, key: rtColIn.trim() || "fn_counter", delta: 1 }
            : { action: rtDbActionIn, collection: rtColIn.trim() || "events" };
        }
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/routes`, {
          name,
          kind: rtKindIn,
          method: rtMethodIn,
          authMode: rtAuthIn,
          config,
          enabled: true,
        });
        setAppRoutes(j?.routes || []);
        setRtNameIn("");
        await loadHostingSnapshot();
        setNotice({ text: `/_fn/${name} rotası kaydedildi.` });
      });
    };

    const removeRoute = (name) => run("rt-del-" + name, async () => {
      const j = await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/routes/${encodeURIComponent(name)}`);
      setAppRoutes(j?.routes || []);
      await loadHostingSnapshot();
      setNotice({ text: `/_fn/${name} silindi.` });
    });

    const testRoute = (name) => run("rt-test-" + name, async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/routes/${encodeURIComponent(name)}/test`, { body: { test: true } });
      setRtTestResult({ name, ...j });
      if (j?.logs) setRouteLogs(j.logs);
      setNotice({ error: !j?.ok, text: `/_fn/${name} test yanıtı: HTTP ${j?.status || 0}` });
    });

    async function loadBillingPlans() {
      if (!auth?.user || !a?.id) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/billing/plans`);
        setBillingPlans(j?.plans || []);
        setActiveSubsCount(j?.activeSubscriptions || 0);
        if (j?.webhooks) setBillingWebhooks(j.webhooks);
      } catch {}
    }

    const seedDefaultBillingPlans = () => run("pl-seed", async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/billing/plans/seed-defaults`, {});
      setBillingPlans(j?.plans || []);
      await loadHostingSnapshot();
      setNotice({ text: "Varsayılan Free / Pro / Enterprise planları oluşturuldu." });
    });

    const saveBillingPlan = (e) => {
      e?.preventDefault?.();
      return run("pl-save", async () => {
        const code = plCodeIn.trim().toLowerCase();
        const name = plNameIn.trim();
        if (!code || !name) throw new Error("Plan kodu ve adı gerekli.");
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/billing/plans`, {
          code,
          name,
          priceCents: Math.max(0, Number(plPriceIn) || 0),
          currency: plCurrIn,
          interval: "month",
          maxMembers: Math.max(1, Number(plMembersIn) || 3),
          maxRecords: Math.max(1, Number(plRecordsIn) || 200),
          maxFnCallsDay: Math.max(0, Number(plFnCallsIn) || 100),
          stripePriceId: plStripeIdIn.trim(),
          iyzicoPlanCode: plIyzicoCodeIn.trim(),
          active: true,
        });
        setBillingPlans(j?.plans || []);
        setPlCodeIn("");
        setPlNameIn("");
        await loadHostingSnapshot();
        setNotice({ text: `${name} (${code}) planı kaydedildi.` });
      });
    };

    const removeBillingPlan = (code) => run("pl-del-" + code, async () => {
      const j = await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/billing/plans/${encodeURIComponent(code)}`);
      setBillingPlans(j?.plans || []);
      await loadHostingSnapshot();
      setNotice({ text: `${code} planı silindi.` });
    });

    async function loadWorkspaceFiles() {
      if (!a?.id || !auth?.user) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/workspace/files`);
        setWsFiles(j?.files || []);
        setWsSummary(j?.summary || { total: 0, migrations: 0, routes: 0, tests: 0, public: 0, totalBytes: 0 });
      } catch {}
    }

    const openWorkspaceFile = (filePath) => run("ws-open", async () => {
      const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/workspace/file?path=${encodeURIComponent(filePath)}`);
      setWsActivePath(j.path);
      setWsContent(j.content ?? "");
    });

    const bootstrapWorkspace = (templateId) => run("ws-boot-" + templateId, async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/workspace/bootstrap`, { templateId, overwrite: false });
      await loadWorkspaceFiles();
      const firstPath = j?.written?.[0]?.path || j?.files?.[0]?.path || "";
      if (firstPath) {
        const f = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/workspace/file?path=${encodeURIComponent(firstPath)}`);
        setWsActivePath(f.path);
        setWsContent(f.content ?? "");
      }
      setNotice({ text: `${j.templateName || templateId} şablonu uygulandı (${j.written?.length || 0} yeni dosya).` });
    });

    const saveWorkspaceFile = () => run("ws-save", async () => {
      if (!wsActivePath) return;
      await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/workspace/file`, { path: wsActivePath, content: wsContent });
      await loadWorkspaceFiles();
      setNotice({ text: `${wsActivePath} kaydedildi.` });
    });

    const deleteWorkspaceFile = () => run("ws-del", async () => {
      if (!wsActivePath) return;
      const target = wsActivePath;
      await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/workspace/file?path=${encodeURIComponent(target)}`);
      setWsActivePath("");
      setWsContent("");
      await loadWorkspaceFiles();
      setNotice({ text: `${target} silindi.` });
    });

    const verifyWorkspaceFiles = () => run("ws-verify", async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/workspace/verify`, { slug: slugify2(slug || a.title) });
      setWsVerify(j?.verification || null);
      if (j?.verification?.ok) {
        setNotice({ text: `Çalışma alanı doğrulaması geçti: ${j.verification.passed ?? 1} test · ${j.verification.mode} · ${j.verification.durationMs || 0} ms.` });
      } else {
        setNotice({ error: true, text: "Çalışma alanı sandbox doğrulaması başarısız oldu; çıktıyı inceleyin." });
      }
    });

    const runWorkspaceAiEdit = (e) => {
      e?.preventDefault?.();
      return run("ws-ai", async () => {
        const prompt = wsPrompt.trim();
        if (prompt.length < 4) throw new Error("Kısa bir düzenleme isteği yazın (en az 4 karakter).");
        const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/workspace/ai-edit`, { prompt, autoVerify: true, maxRepairs: 1, slug: slugify2(slug || a.title) });
        setWsAiResult(j);
        if (j?.verification) setWsVerify(j.verification);
        await loadWorkspaceFiles();
        setWsPrompt("");
        if (j?.ok) setNotice({ text: `AI düzenlemesi ve sandbox testi geçti (${j.attempts} deneme).` });
        else setNotice({ error: true, text: j?.error || "AI düzenlemesi sonrası testler geçmedi; çıktıyı inceleyin." });
      });
    };

    async function loadChannels() {
      if (!auth?.user || !a?.id) return;
      try {
        const [cj, cvj] = await Promise.all([
          api("GET", `/api/apps/${encodeURIComponent(a.id)}/channels`),
          api("GET", `/api/apps/${encodeURIComponent(a.id)}/channels/conversations`),
        ]);
        setChData(cj);
        setChConvs(cvj?.conversations || []);
        const wa = cj?.channels?.whatsapp;
        const tg = cj?.channels?.telegram;
        if (wa) {
          setWaEnabled(!!wa.enabled);
          setWaPhoneId(wa.config?.phoneNumberId || "");
          setWaAutoDraft(!!wa.config?.autoDraft);
          setWaBizCtx(wa.config?.businessContext || "");
        }
        if (tg) {
          setTgEnabled(!!tg.enabled);
          setTgBotUser(tg.config?.botUsername || "");
        }
      } catch {}
    }

    async function openChannelThread(convId) {
      if (!convId || !a?.id) return;
      setChActiveConvId(convId);
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/channels/conversations/${encodeURIComponent(convId)}/messages?markRead=1`);
        setChThread(j);
        const pending = (j?.drafts || []).find((d) => d.status === "pending");
        if (pending && !chReplyText) setChReplyText(pending.body || "");
        await loadChannels();
      } catch (e) {
        setNotice({ error: true, text: e?.message || "Konuşma yüklenemedi." });
      }
    }

    const saveWhatsAppConfig = (e) => {
      e?.preventDefault?.();
      return run("ch-wa-save", async () => {
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/channels/whatsapp`, {
          enabled: waEnabled,
          phoneNumberId: waPhoneId.trim(),
          autoDraft: waAutoDraft,
          businessContext: waBizCtx,
          ...(waVerifyTok.trim() ? { verifyToken: waVerifyTok.trim() } : {}),
          ...(waAppSecret.trim() ? { appSecret: waAppSecret.trim() } : {}),
          ...(waAccessTok.trim() ? { accessToken: waAccessTok.trim() } : {}),
        });
        setWaVerifyTok("");
        setWaAppSecret("");
        setWaAccessTok("");
        await loadChannels();
        if (j?.generatedVerifyToken) {
          setNotice({ text: `WhatsApp kaydedildi. Oluşturulan verify token (yalnız şimdi görünür): ${j.generatedVerifyToken}` });
        } else {
          setNotice({ text: "WhatsApp Cloud API ayarları şifreli olarak kaydedildi." });
        }
      });
    };

    const saveTelegramConfig = (e) => {
      e?.preventDefault?.();
      return run("ch-tg-save", async () => {
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/channels/telegram`, {
          enabled: tgEnabled,
          botUsername: tgBotUser.trim(),
          ...(tgBotTok.trim() ? { botToken: tgBotTok.trim() } : {}),
          ...(tgWebhookSec.trim() ? { webhookSecret: tgWebhookSec.trim() } : {}),
        });
        setTgBotTok("");
        setTgWebhookSec("");
        await loadChannels();
        if (j?.generatedWebhookSecret) {
          setNotice({ text: `Telegram kaydedildi. Webhook belirteci (yalnız şimdi görünür): ${j.generatedWebhookSecret}` });
        } else {
          setNotice({ text: "Telegram Bot ayarları şifreli olarak kaydedildi." });
        }
      });
    };

    const registerTelegramWebhook = () => run("ch-tg-wh", async () => {
      await api("POST", `/api/apps/${encodeURIComponent(a.id)}/channels/telegram/register-webhook`, { confirm: true });
      setNotice({ text: "Telegram webhook adresi Telegram API'ye kaydedildi." });
    });

    const simulateChannelInbound = (channel) => run("ch-sim-" + channel, async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/channels/${channel}/simulate-inbound`, {
        senderName: channel === "whatsapp" ? "Örnek Eczane Bayisi" : "Örnek Telegram Müşterisi",
        from: channel === "whatsapp" ? "905551112233" : "987654321",
        body: channel === "whatsapp"
          ? "Merhaba, toplu B2B sipariş için güncel fiyat listesi alabilir miyim?"
          : "Merhaba, siparişimin kargo durumu nedir?",
      });
      await loadChannels();
      if (j?.conversation?.id) await openChannelThread(j.conversation.id);
      setNotice({ text: `Örnek ${channel === "whatsapp" ? "WhatsApp" : "Telegram"} mesajı gelen kutusuna eklendi.` });
    });

    const generateChannelAiDraft = () => run("ch-draft", async () => {
      if (!chActiveConvId) return;
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/channels/conversations/${encodeURIComponent(chActiveConvId)}/ai-draft`, {});
      if (j?.draft?.body) setChReplyText(j.draft.body);
      await openChannelThread(chActiveConvId);
      setNotice({ text: "AI yanıt taslağı hazırlandı. Onaylayıp göndermeden önce düzenleyebilirsin." });
    });

    const sendChannelReply = (draftId = "") => run("ch-send", async () => {
      if (!chActiveConvId) return;
      const text = chReplyText.trim();
      if (!text) throw new Error("Gönderilecek mesaj metni boş olamaz.");
      await api("POST", `/api/apps/${encodeURIComponent(a.id)}/channels/conversations/${encodeURIComponent(chActiveConvId)}/send`, {
        confirm: true,
        dryRun: chDryRun,
        body: text,
        ...(draftId ? { draftId } : {}),
      });
      setChReplyText("");
      await openChannelThread(chActiveConvId);
      setNotice({ text: chDryRun ? "Yanıt simülasyon modunda (dry-run) kaydedildi." : "Yanıt kanal API üzerinden gönderildi." });
    });

    const discardChannelDraft = (draftId) => run("ch-disc-" + draftId, async () => {
      await api("POST", `/api/apps/${encodeURIComponent(a.id)}/channels/drafts/${encodeURIComponent(draftId)}/discard`, {});
      await openChannelThread(chActiveConvId);
      setNotice({ text: "Taslak iptal edildi." });
    });

    const updateContactStage = (contactId, crmStage) => run("ch-stage", async () => {
      await api("PATCH", `/api/apps/${encodeURIComponent(a.id)}/channels/contacts/${encodeURIComponent(contactId)}`, { crmStage });
      await openChannelThread(chActiveConvId);
      setNotice({ text: `CRM aşaması güncellendi: ${crmStage}` });
    });

    async function loadAppFiles() {
      if (!auth?.user || !a?.id) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/files`);
        setAppFiles(j?.files || []);
        setStorageTotalBytes(j?.totalBytes || 0);
      } catch {}
    }

    const deleteAppFile = (fileId, filename) => run("fil-del-" + fileId, async () => {
      await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/files/${encodeURIComponent(fileId)}`);
      await loadAppFiles();
      await loadHostingSnapshot();
      setNotice({ text: `${filename || fileId} silindi.` });
    });

    async function loadCronJobs() {
      if (!auth?.user || !a?.id) return;
      try {
        const j = await api("GET", `/api/apps/${encodeURIComponent(a.id)}/cron/jobs`);
        setCronJobs(j?.jobs || []);
        setCronRuns(j?.runs || []);
      } catch {}
    }

    const saveCronJob = (e) => {
      e?.preventDefault?.();
      return run("cj-save", async () => {
        const name = cjNameIn.trim().toLowerCase();
        if (!name) throw new Error("Görev adı gerekli (ör. gunluk-ozet).");
        let config = {};
        if (cjKindIn === "fn_route") config = { routeName: cjTargetIn.trim().toLowerCase(), payload: {} };
        else if (cjKindIn === "db_cleanup") config = { collection: cjTargetIn.trim(), olderThanDays: Math.max(1, Number(cjDaysIn) || 30) };
        else config = { sourceCollection: cjTargetIn.trim(), targetCollection: cjTarget2In.trim(), label: name };
        const j = await api("PUT", `/api/apps/${encodeURIComponent(a.id)}/cron/jobs`, {
          name,
          schedule: cjSchedIn.trim() || "@daily",
          actionKind: cjKindIn,
          config,
          enabled: true,
        });
        setCronJobs(j?.jobs || []);
        setCjNameIn("");
        await loadHostingSnapshot();
        setNotice({ text: `${name} zamanlanmış görevi kaydedildi.` });
      });
    };

    const deleteCronJob = (name) => run("cj-del-" + name, async () => {
      const j = await api("DELETE", `/api/apps/${encodeURIComponent(a.id)}/cron/jobs/${encodeURIComponent(name)}`);
      setCronJobs(j?.jobs || []);
      await loadHostingSnapshot();
      setNotice({ text: `${name} görevi silindi.` });
    });

    const runCronJobNow = (name) => run("cj-run-" + name, async () => {
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/cron/jobs/${encodeURIComponent(name)}/run`, {});
      setCronRuns(j?.runs || []);
      await loadCronJobs();
      setNotice({ error: !j?.ok, text: j?.ok ? `${name} görevi çalıştırıldı.` : (j?.error || `${name} görevi hata verdi.`) });
    });

    useEffect(() => {
      if (!a?.id || !auth?.user) return;
      let alive = true;
      loadHostingSnapshot();
      loadFnSecrets();
      loadBillingPlans();
      loadWorkspaceFiles();
      loadChannels();
      loadSupabaseMgmtStatus();

      loadAppFiles();
      loadCronJobs();
      api("GET", `/api/apps/${encodeURIComponent(a.id)}/releases`).then((j) => {
        if (alive) setRs(j);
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
        if (state?.connected) {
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
        if (copyText) { await copyText(text, notify, msg); }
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
      if (targetSlug !== (a.slug || "") || seoTitle.trim() !== (a.title || "") || seoDesc.trim() !== (a.description || "") || cat !== (a.category || "diger")) {
        await api("PUT", `/api/apps/${a.id}/seo`, {
          ...(targetSlug && targetSlug !== (a.slug || "") ? { slug: targetSlug } : {}),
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
        setRsVer((v) => v + 1);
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

    const activeSupabaseRef = (() => {
      if (supabaseSelectedRef && /^[a-z0-9]{20}$/.test(supabaseSelectedRef)) return supabaseSelectedRef;
      const m = String(supabaseUrl || "").trim().toLowerCase().match(/https?:\/\/([a-z0-9]{20})\.supabase\.(?:co|in|net)/);
      return m ? m[1] : "";
    })();

    async function loadSupabaseMgmtStatus() {
      if (!auth?.user) return;
      try {
        const st = await api("GET", "/api/dot/supabase/status");
        setSbStatus(st);
      } catch {}
    }

    async function loadSupabaseOverview(ref = activeSupabaseRef) {
      if (!auth?.user || !ref) return;
      try {
        const [ov, fnData] = await Promise.all([
          api("GET", `/api/dot/supabase/projects/${encodeURIComponent(ref)}/overview`),
          api("GET", `/api/dot/supabase/projects/${encodeURIComponent(ref)}/functions`),
        ]);
        setSbOverview(ov);
        if (ov?.rls) setSbRlsReport(ov.rls);
        if (Array.isArray(fnData?.templates)) {
          setSbFnTemplates(fnData.templates);
          if (!sbFnCode) {
            const first = fnData.templates.find((t) => t.id === sbFnTpl) || fnData.templates[0];
            if (first) { setSbFnCode(first.code || ""); setSbFnVerifyJwt(first.verifyJwt !== false); }
          }
        }
      } catch (e) {
        setNotice({ error: true, text: e?.message || "Supabase proje özeti yüklenemedi." });
      }
    }

    const connectSupabasePat = (e) => {
      e?.preventDefault?.();
      return run("sb-pat", async () => {
        const tok = sbPatIn.trim();
        if (!tok) throw new Error("Supabase Personal Access Token (sbp_...) gir.");
        const j = await api("POST", "/api/dot/supabase/token", { token: tok });
        setSbPatIn("");
        setSbStatus({ configured: sbStatus?.configured || false, connected: true, authMode: "pat", tokenHint: j.tokenHint });
        try {
          const pj = await api("GET", "/api/dot/supabase/projects");
          if (pj?.projects) setSupabaseProjects(pj.projects);
        } catch {}
        setNotice({ text: `Supabase PAT bağlandı (${j.tokenHint} · ${j.projectsCount || 0} proje).` });
      });
    };

    const disconnectSupabaseCred = () => run("sb-disc", async () => {
      await api("DELETE", "/api/dot/supabase");
      setSbStatus((p) => ({ ...(p || {}), connected: false, authMode: null, tokenHint: "" }));
      setSbOverview(null);
      setSupabaseProjects([]);
      setNotice({ text: "Supabase yönetim bağlantısı kesildi." });
    });

    const runSupabaseRlsAudit = () => run("sb-rls", async () => {
      if (!activeSupabaseRef) throw new Error("Önce geçerli bir Supabase projesi seç veya URL gir.");
      const j = await api("POST", `/api/dot/supabase/projects/${encodeURIComponent(activeSupabaseRef)}/rls-audit`, {});
      setSbRlsReport(j);
      setNotice({ error: (j?.summary?.critical || 0) > 0, text: `RLS denetimi: ${j?.summary?.total || 0} tablo, ${j?.summary?.critical || 0} kritik açık.` });
    });

    const runSupabaseWorkspaceMigrate = () => run("sb-mig-ws", async () => {
      if (!activeSupabaseRef) throw new Error("Önce geçerli bir Supabase projesi seç veya URL gir.");
      const j = await api("POST", `/api/dot/supabase/projects/${encodeURIComponent(activeSupabaseRef)}/migrate`, {
        appId: a.id,
        convertSqlite: true,
        enableRls: sbMigRls,
        confirm: true,
      });
      await loadSupabaseOverview(activeSupabaseRef);
      setNotice({ text: `Çalışma alanı SQL migrasyonu uygulandı (${j?.applied?.length || 0} dosya).` });
    });

    const runSupabaseCustomMigrate = (sqlOverride = "", nameOverride = "") => run("sb-mig-sql", async () => {
      if (!activeSupabaseRef) throw new Error("Önce geçerli bir Supabase projesi seç veya URL gir.");
      const sql = (sqlOverride || sbMigSql).trim();
      if (!sql) throw new Error("Uygulanacak SQL kodu boş olamaz.");
      const j = await api("POST", `/api/dot/supabase/projects/${encodeURIComponent(activeSupabaseRef)}/migrate`, {
        name: (nameOverride || sbMigName).trim() || "manual",
        sql,
        enableRls: sqlOverride ? false : sbMigRls,
        confirm: true,
      });
      if (!sqlOverride) setSbMigSql("");
      await loadSupabaseOverview(activeSupabaseRef);
      setNotice({ text: `SQL migrasyonu Supabase’e uygulandı (${j?.applied?.length || 1} kayıt).` });
    });

    const deploySupabaseEdgeFn = (e) => {
      e?.preventDefault?.();
      return run("sb-fn-dep", async () => {
        if (!activeSupabaseRef) throw new Error("Önce geçerli bir Supabase projesi seç veya URL gir.");
        const j = await api("POST", `/api/dot/supabase/projects/${encodeURIComponent(activeSupabaseRef)}/functions/deploy`, {
          slug: sbFnSlug.trim(),
          templateId: sbFnTpl,
          code: sbFnCode,
          verifyJwt: sbFnVerifyJwt,
          confirm: true,
        });
        await loadSupabaseOverview(activeSupabaseRef);
        setNotice({ text: `Edge Function yayınlandı: ${j.invokeUrl}` });
      });
    };

    const saveSupabaseSecret = (e) => {
      e?.preventDefault?.();
      return run("sb-sec-save", async () => {
        if (!activeSupabaseRef) throw new Error("Önce geçerli bir Supabase projesi seç veya URL gir.");
        const name = sbSecName.trim().toUpperCase();
        const value = sbSecVal;
        if (!name || !value) throw new Error("Gizli anahtar adı ve değeri gerekli.");
        await api("POST", `/api/dot/supabase/projects/${encodeURIComponent(activeSupabaseRef)}/secrets`, {
          secrets: [{ name, value }],
          confirm: true,
        });
        setSbSecName("");
        setSbSecVal("");
        await loadSupabaseOverview(activeSupabaseRef);
        setNotice({ text: `${name} Supabase projesine gönderildi.` });
      });
    };

    // Canlı Chromium ön-kontrol & Tam Yığın (Node 22 + SQLite + Docker) işlemleri
    const isFullstackApp = !!(hosting?.backend?.hasGitmappDbScript || /GitmappDB|GitmappBackend|GitmappAuth|\/_api\/|\/_auth\/|\/_data\//i.test(String(a.html || "")));

    const runRuntimeVerify = () => run("rtverify", async () => {
      if (!auth?.user) { openAuth?.("Tarayıcı doğrulaması için giriş yap."); return; }
      const j = await api("POST", "/api/ai/verify-runtime", { html: a.html || "", kind: a.kind || "app" });
      const rep = j?.runtimeReport || j;
      setRtReport(rep);
      setRtExpanded(!!(rep && !rep.passed && !rep.skipped));
      if (rep?.skipped) setNotice({ text: "Tarayıcı doğrulaması atlandı: " + (rep.reason || "Headless Chromium kullanılamıyor.") });
      else if (rep?.passed) setNotice({ text: `Tarayıcı doğrulaması geçti (${rep.durationMs || 0} ms · ${rep.clickedCount || 0} etkileşim).` });
      else setNotice({ error: true, text: `Tarayıcı doğrulamasında ${(rep?.issues?.length || rep?.pageErrors?.length || 1)} sorun bulundu.` });
    });

    const runFullstackVerify = () => run("fsverify", async () => {
      if (!auth?.user) { openAuth?.("Sandbox doğrulaması için giriş yap."); return; }
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/fullstack/verify`, { slug: slugify2(slug || a.title) });
      setFsVerify(j?.verification || null);
      if (j?.verification?.ok) {
        setNotice({ text: `Sandbox doğrulaması geçti: ${j.verification.passed ?? 1} test · ${j.verification.durationMs || 0} ms.` });
      } else {
        setNotice({ error: true, text: "Sandbox doğrulaması başarısız oldu; test çıktısını inceleyin." });
      }
    });

    const downloadFullstackZip = () => run("fszip", async () => {
      if (!auth?.user) { openAuth?.("Proje paketini indirmek için giriş yap."); return; }
      const targetSlug = slugify2(slug || a.title) || "gitmapp-app";
      const headers = { "Content-Type": "application/json" };
      const tok = getToken ? getToken() : "";
      if (tok) headers.Authorization = "Bearer " + tok;
      const resp = await fetch(API + `/api/apps/${encodeURIComponent(a.id)}/fullstack/download`, {
        method: "POST",
        headers,
        body: JSON.stringify({ slug: targetSlug })
      });
      if (!resp.ok) {
        const txt = await resp.text();
        let m = txt;
        try { m = JSON.parse(txt).error || m; } catch {}
        throw new Error(m || `ZIP indirilemedi (HTTP ${resp.status})`);
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objUrl;
      link.download = `${targetSlug}-fullstack.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      setNotice({ text: `${targetSlug}-fullstack.zip indirildi (8 dosya · Node 22 + SQLite + Docker).` });
    });

    const exportFullstackFiles = () => run("fsexport", async () => {
      if (!auth?.user) { openAuth?.("Dosyaları incelemek için giriş yap."); return; }
      if (fsExport) { setFsExport(null); return; }
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/fullstack/export`, { slug: slugify2(slug || a.title) });
      setFsExport(j);
      if (j?.files?.length) {
        const preferred = j.files.find((f) => f.path === "Dockerfile") || j.files[0];
        setFsActivePath(preferred.path);
      }
    });

    const pushFullstackGithub = () => run("fspush", async () => {
      if (!auth?.user) { openAuth?.("GitHub’a göndermek için giriş yap."); return; }
      const j = await api("POST", `/api/apps/${encodeURIComponent(a.id)}/fullstack/push-github`, { slug: slugify2(slug || a.title) });
      setFsPush(j);
      if (j?.repoUrl) {
        setVpsRepoUrl(j.repoUrl);
        upd({ ...a, github_repo: j.repoUrl });
      }
      setNotice({ text: `Tam yığın proje GitHub’a gönderildi (${j?.filesPushed?.length || 8} dosya).` });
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
        { n: 3, state: "idle", title: "Adım 3: Caddy ve Alan Adı Yönlendirildi", detail: "Bekliyor" },
        { n: 4, state: "idle", title: "Adım 4: Canlı Site & TLS Doğrulaması", detail: "Bekliyor" }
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
            mode: vpsMode,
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
                return html`
                  <section class="pc-sec-bar" aria-label="Yayın öncesi güvenlik ve kalite denetimi">
                    <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span class=${"pc-badge " + (security.status === "block" ? "err" : security.status === "warn" ? "warn" : "ok")}>
                        <${Icon} n=${security.status === "block" ? "alert" : "shield"} s=${12}/>
                        ${security.status === "block" ? "Kritik Güvenlik Uyarısı" : security.status === "warn" ? `Denetim: ${security.score}/100` : `Güvenlik & Kalite Tam · ${security.score}/100`}
                      </span>
                      <span class="pc-help">${checks[0]?.title || "Güvenlik ve yayın denetimi"}</span>
                    </div>
                    <button type="button" class="btn g s" onClick=${() => setSecExpanded((v) => !v)}>
                      ${secExpanded ? "Gizle" : `Ayrıntılar (${checks.length})`}
                    </button>
                  </section>

                  ${secExpanded && checks.length > 0 && html`
                    <div class="pc-sec-list">
                      ${checks.map((c) => html`
                        <div key=${c.id} class="pc-sec-item">
                          <span class=${"pc-badge " + (c.severity === "fail" ? "err" : c.severity === "warn" ? "warn" : "ok")}>
                            ${c.severity === "fail" ? "Engel" : c.severity === "warn" ? "Öneri" : "Geçti"}
                          </span>
                          <div>
                            <b>${c.title}</b>
                            <div class="pc-help">${c.detail}</div>
                          </div>
                        </div>
                      `)}
                    </div>
                  `}
                `;
              })()}

              <section class="pc-sec-bar" aria-label="Canlı Chromium çalışma testi">
                <div style=${{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  <span class=${"pc-badge " + (!rtReport ? "" : rtReport.skipped ? "warn" : rtReport.passed ? "ok" : "err")}>
                    <${Icon} n=${!rtReport ? "activity" : rtReport.passed ? "check" : "alert"} s=${12}/>
                    ${!rtReport
                      ? "Tarayıcı Testi Bekliyor"
                      : rtReport.skipped
                        ? "Atlandı"
                        : rtReport.passed
                          ? `Geçti · ${rtReport.durationMs || 0} ms · ${rtReport.clickedCount || 0} etkileşim`
                          : `Hata · ${(rtReport.issues?.length || rtReport.pageErrors?.length || 1)} sorun`}
                  </span>
                  <span class="pc-help">Tarayıcı Çalışma Testi (Chromium)</span>
                </div>
                <div class="pc-actions-row">
                  ${rtReport && !rtReport.skipped && ((rtReport.issues?.length || 0) > 0 || (rtReport.pageErrors?.length || 0) > 0 || (rtReport.consoleErrors?.length || 0) > 0) && html`
                    <button type="button" class="btn g s" onClick=${() => setRtExpanded((v) => !v)}>
                      ${rtExpanded ? "Gizle" : "Ayrıntılar"}
                    </button>
                  `}
                  <button type="button" class="btn g s" disabled=${busy === "rtverify" || !a.html} onClick=${runRuntimeVerify}>
                    ${busy === "rtverify" ? "Doğrulanıyor…" : "Tarayıcıda Doğrula"}
                  </button>
                </div>
              </section>

              ${rtExpanded && rtReport && !rtReport.skipped && html`
                <div class="pc-sec-list">
                  ${[...(rtReport.issues || []), ...(rtReport.pageErrors || []), ...(rtReport.consoleErrors || [])].slice(0, 8).map((item, i) => html`
                    <div key=${i} class="pc-sec-item">
                      <span class="pc-badge err">Hata</span>
                      <div>
                        <div class="pc-help">${typeof item === "string" ? item : (item?.message || item?.detail || JSON.stringify(item))}</div>
                      </div>
                    </div>
                  `)}
                </div>
              `}

              <div class="pc-grid-2">
                <section class="pc-card">
                  <div class="pc-card-head">
                    <h3><${Icon} n="globe" s=${15}/> Web Yayını</h3>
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
                    <button type="button" class="btn" style=${{ flex: 1 }} disabled=${radarHold || security?.status === "block" || busy === "pub"} onClick=${publishApp}>
                      <${Icon} n="rocket" s=${14}/>
                      ${busy === "pub" ? "Yayınlanıyor…" : (a.url ? (rs?.same ? "Yeniden Yayınla" : "Değişiklikleri Yayınla") : "Şimdi Yayınla")}
                    </button>
                    <button type="button" class="btn g" onClick=${toggleCandidatePreview}>${candHtml ? "Önizlemeyi Kapat" : "Taslağı Önizle"}</button>
                    ${!primaryDomain && html`<button type="button" class="btn g" onClick=${() => setTab("domains")}>+ Alan Adı Bağla</button>`}
                  </div>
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

              <section class="pc-card" id="pc-fullstack-card" aria-label="Tam yığın Node.js 22 Docker proje paketi">
                <div class="pc-card-head">
                  <h3><${Icon} n="layers" s=${15}/> Tam Yığın Proje Paketi (Node.js 22 + SQLite + Docker)</h3>
                  <span class=${"pc-badge " + (isFullstackApp ? "ok" : "accent")}>
                    ${isFullstackApp ? "Tam Yığın Algılandı" : "Taşınabilir Node 22 Paketi"}
                  </span>
                </div>
                <p class="pc-help">Uygulamanı sıfır harici npm bağımlılıklı 8 dosyalı bağımsız sunucuya (<code>package.json</code>, <code>server.mjs</code>, <code>server.test.mjs</code>, <code>Dockerfile</code>, <code>docker-compose.yml</code>, <code>.env.example</code>, <code>README.md</code>, <code>public/index.html</code>) dönüştür, izole sandbox içinde test et veya ZIP olarak indir.</p>
                <div class="pc-actions-row">
                  <button type="button" class="btn s" disabled=${busy === "fsverify" || !a.html} onClick=${runFullstackVerify}>
                    <${Icon} n="check" s=${13}/> ${busy === "fsverify" ? "Sandbox Testi Sürüyor…" : "Sandbox’ta Test Et"}
                  </button>
                  <button type="button" class="btn g s" disabled=${busy === "fszip" || !a.html} onClick=${downloadFullstackZip}>
                    <${Icon} n="download" s=${13}/> ${busy === "fszip" ? "Hazırlanıyor…" : "Docker Projesini İndir (.zip)"}
                  </button>
                  <button type="button" class="btn g s" disabled=${busy === "fsexport" || !a.html} onClick=${exportFullstackFiles}>
                    <${Icon} n="code" s=${13}/> ${fsExport ? "Dosya Önizlemesini Kapat" : (busy === "fsexport" ? "Yükleniyor…" : "Dosyaları İncele (8)")}
                  </button>
                  ${auth?.user?.github && html`
                    <button type="button" class="btn g s" disabled=${busy === "fspush" || !a.html} onClick=${pushFullstackGithub}>
                      <${Icon} n="github" s=${13}/> ${busy === "fspush" ? "Gönderiliyor…" : "Tam Yığın Depoyu GitHub’a Gönder"}
                    </button>
                  `}
                </div>

                ${fsVerify && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div class="pc-actions-row">
                      <span class=${"pc-badge " + (fsVerify.ok ? "ok" : "err")}>
                        ${fsVerify.ok
                          ? `${fsVerify.passed ?? 1} test geçti · ${fsVerify.durationMs || 0} ms`
                          : `Başarısız (çıkış ${fsVerify.exitCode}) · ${fsVerify.failed ?? 1} hata`}
                      </span>
                      <span class="pc-help">${fsVerify.filesCount || 8} dosya izole Node 22 sandbox’ta doğrulandı</span>
                    </div>
                    ${fsVerify.output && html`
                      <details class="rel-hist" open=${!fsVerify.ok}>
                        <summary>Sandbox test çıktısı</summary>
                        <pre class="pub-log">${fsVerify.output}</pre>
                      </details>
                    `}
                  </div>
                `}

                ${fsPush?.repoUrl && html`
                  <div class="pc-actions-row">
                    <span class="pc-badge ok">GitHub’a gönderildi (${fsPush.filesPushed?.length || 8} dosya)</span>
                    <a class="pc-help" href=${fsPush.repoUrl} target="_blank" rel="noopener noreferrer">${fsPush.repoUrl}</a>
                  </div>
                `}

                ${fsExport?.files?.length > 0 && (() => {
                  const activeFile = fsExport.files.find((f) => f.path === fsActivePath) || fsExport.files[0];
                  return html`
                    <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                      <div class="pc-actions-row" role="tablist" aria-label="Paket dosyaları">
                        ${fsExport.files.map((f) => html`
                          <button
                            key=${f.path}
                            type="button"
                            role="tab"
                            aria-selected=${activeFile.path === f.path}
                            class=${"btn " + (activeFile.path === f.path ? "" : "g") + " s"}
                            onClick=${() => setFsActivePath(f.path)}
                          >${f.path}</button>
                        `)}
                        <button type="button" class="btn g s" style=${{ marginLeft: "auto" }} onClick=${() => copy(activeFile.content, `${activeFile.path} panoya kopyalandı`)}>
                          <${Icon} n="copy" s=${12}/> Dosyayı Kopyala
                        </button>
                      </div>
                      <pre class="pub-log" style=${{ maxHeight: "260px", overflow: "auto" }}>${activeFile.content.slice(0, 12000)}</pre>
                    </div>
                  `;
                })()}
              </section>

              <section class="pc-card" id="pc-workspace-card" aria-label="Çok dosyalı proje çalışma alanı">
                <div class="pc-card-head">
                  <h3><${Icon} n="code" s=${15}/> Çok Dosyalı Çalışma Alanı (SQL + API + Test)</h3>
                  <span class=${"pc-badge " + (wsSummary.total > 0 ? "ok" : "accent")}>
                    ${wsSummary.total} dosya · ${wsSummary.migrations} SQL · ${wsSummary.routes} rota · ${wsSummary.tests} test
                  </span>
                </div>
                <p class="pc-help">Projeni tek HTML sınırından çıkar: gerçek ilişkisel SQLite migrasyonları (<code>db/*.sql</code>), atomik transaction destekli API rotaları (<code>server/routes/*.mjs</code>) ve izole sandbox testleri (<code>tests/*.test.mjs</code>) ekle.</p>
                <div class="pc-actions-row">
                  <button type="button" class="btn g s" disabled=${busy.startsWith("ws-boot-")} onClick=${() => bootstrapWorkspace("b2b-erp")}>
                    <${Icon} n="layers" s=${13}/> B2B ERP Şablonu
                  </button>
                  <button type="button" class="btn g s" disabled=${busy.startsWith("ws-boot-")} onClick=${() => bootstrapWorkspace("b2b-omnichannel")}>
                    <${Icon} n="message" s=${13}/> WhatsApp + Telegram B2B
                  </button>
                  <button type="button" class="btn g s" disabled=${busy.startsWith("ws-boot-")} onClick=${() => bootstrapWorkspace("crm-messaging")}>
                    <${Icon} n="sparkles" s=${13}/> CRM Şablonu
                  </button>
                  <button type="button" class="btn g s" disabled=${busy.startsWith("ws-boot-")} onClick=${() => bootstrapWorkspace("blank-fullstack")}>
                    <${Icon} n="code" s=${13}/> Boş Şablon
                  </button>
                  <button type="button" class="btn s" disabled=${busy === "ws-verify" || !wsFiles.length} onClick=${verifyWorkspaceFiles}>
                    <${Icon} n="check" s=${13}/> ${busy === "ws-verify" ? "Test Ediliyor…" : "Çalışma Alanını Doğrula"}
                  </button>
                </div>

                ${wsFiles.length > 0 && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div class="pc-actions-row" role="tablist" aria-label="Çalışma alanı dosyaları">
                      ${wsFiles.map((f) => html`
                        <button
                          key=${f.path}
                          type="button"
                          role="tab"
                          aria-selected=${wsActivePath === f.path}
                          class=${wsActivePath === f.path ? "btn s" : "btn g s"}
                          onClick=${() => openWorkspaceFile(f.path)}
                        >
                          ${f.path}
                        </button>
                      `)}
                    </div>
                    ${wsActivePath && html`
                      <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        <textarea
                          class="pc-ta"
                          aria-label=${`${wsActivePath} dosya içeriği`}
                          rows="10"
                          style=${{ fontFamily: "monospace", fontSize: "12px" }}
                          value=${wsContent}
                          onInput=${(e) => setWsContent(e.target.value)}
                        ></textarea>
                        <div class="pc-actions-row">
                          <button type="button" class="btn s" disabled=${busy === "ws-save"} onClick=${saveWorkspaceFile}>Kaydet</button>
                          <button type="button" class="btn g s" disabled=${busy === "ws-del"} onClick=${deleteWorkspaceFile}>Sil</button>
                          <span class="pc-help" style=${{ marginLeft: "auto" }}>${wsActivePath}</span>
                        </div>
                      </div>
                    `}
                  </div>
                `}

                <form class="pc-actions-row" onSubmit=${runWorkspaceAiEdit}>
                  <input
                    class="pc-in"
                    style=${{ flex: "1 1 240px" }}
                    aria-label="Çok dosyalı yapay zekâ düzenleme isteği"
                    placeholder="ör. /api/erp içine müşteri bazlı iskonto kolonu ve test ekle"
                    value=${wsPrompt}
                    onInput=${(e) => setWsPrompt(e.target.value)}
                  />
                  <button type="submit" class="btn s" disabled=${busy === "ws-ai" || wsPrompt.trim().length < 4}>
                    <${Icon} n="sparkles" s=${13}/> ${busy === "ws-ai" ? "Üretiliyor & Test…" : "AI ile Üret & Test Et"}
                  </button>
                </form>

                ${wsAiResult?.summary && html`
                  <p class="pc-help"><b>Son AI özeti (${wsAiResult.attempts} deneme):</b> ${wsAiResult.summary}</p>
                `}

                ${wsVerify && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div class="pc-actions-row">
                      <span class=${"pc-badge " + (wsVerify.ok ? "ok" : "err")}>
                        ${wsVerify.ok
                          ? `${wsVerify.passed ?? 1} test geçti · ${wsVerify.mode} · ${wsVerify.durationMs || 0} ms`
                          : `Başarısız (çıkış ${wsVerify.exitCode}) · ${wsVerify.failed ?? 1} hata`}
                      </span>
                      ${Array.isArray(wsVerify.testFiles) && html`<span class="pc-help">${wsVerify.testFiles.join(", ")}</span>`}
                    </div>
                    ${wsVerify.output && html`
                      <details class="rel-hist" open=${!wsVerify.ok}>
                        <summary>Çalışma alanı sandbox çıktısı</summary>
                        <pre class="pub-log">${wsVerify.output}</pre>
                      </details>
                    `}
                  </div>
                `}
              </section>

              <section class="pc-card" id="pc-channels-card" aria-label="WhatsApp Cloud API ve Telegram Bot kanalları">
                <div class="pc-card-head">
                  <h3><${Icon} n="message" s=${15}/> WhatsApp Cloud API & Telegram Bot (İki Yönlü CRM)</h3>
                  <span class=${"pc-badge " + ((chData?.channels?.whatsapp?.enabled || chData?.channels?.telegram?.enabled) ? "ok" : "accent")}>
                    ${(chData?.channels?.whatsapp?.enabled ? 1 : 0) + (chData?.channels?.telegram?.enabled ? 1 : 0)} aktif kanal · ${chData?.summary?.openConversations || 0} konuşma · ${chData?.summary?.pendingDrafts || 0} taslak
                  </span>
                </div>
                <p class="pc-help">İmzalı webhook (Meta <code>X-Hub-Signature-256</code> / Telegram gizli belirteci) ile gelen mesajları CRM’e al, AI yanıt taslağı üret ve yalnızca açık onayınla (<code>confirm: true</code>) gönder. Sırlar AES-256-GCM şifreli saklanır ve düz metin dönmez.</p>

                <div class="pc-grid-2">
                  <form class="pc-card" onSubmit=${saveWhatsAppConfig} style=${{ gap: "8px" }}>
                    <div class="pc-card-head">
                      <h3>WhatsApp Cloud API</h3>
                      <span class=${"pc-badge " + (chData?.channels?.whatsapp?.enabled ? "ok" : "")}>${chData?.channels?.whatsapp?.enabled ? "Açık" : "Kapalı"}</span>
                    </div>
                    <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                      <input type="checkbox" aria-label="WhatsApp kanalını etkinleştir" checked=${waEnabled} onChange=${(e) => setWaEnabled(e.target.checked)} />
                      Kanalı etkinleştir
                    </label>
                    <input class="pc-in" aria-label="WhatsApp Phone Number ID" placeholder="Phone Number ID (ör. 102938475610)" value=${waPhoneId} onInput=${(e) => setWaPhoneId(e.target.value)} />
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="WhatsApp Verify Token" placeholder=${chData?.channels?.whatsapp?.secrets?.hasVerifyToken ? `Verify Token (${chData.channels.whatsapp.secrets.verifyTokenHint})` : "Verify Token (boşsa otomatik üretilir)"} value=${waVerifyTok} onInput=${(e) => setWaVerifyTok(e.target.value)} />
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="WhatsApp App Secret" placeholder=${chData?.channels?.whatsapp?.secrets?.hasAppSecret ? `App Secret (${chData.channels.whatsapp.secrets.appSecretHint})` : "App Secret (HMAC doğrulama)"} value=${waAppSecret} onInput=${(e) => setWaAppSecret(e.target.value)} />
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="WhatsApp Access Token" placeholder=${chData?.channels?.whatsapp?.secrets?.hasAccessToken ? `Access Token (${chData.channels.whatsapp.secrets.accessTokenHint})` : "Access Token (gönderim için)"} value=${waAccessTok} onInput=${(e) => setWaAccessTok(e.target.value)} />
                    <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                      <input type="checkbox" aria-label="Gelen mesajda otomatik taslak oluştur" checked=${waAutoDraft} onChange=${(e) => setWaAutoDraft(e.target.checked)} />
                      Gelen mesajda otomatik taslak (pending) oluştur
                    </label>
                    <textarea class="pc-ta" aria-label="İşletme bilgileri (menü, fiyat, saat, adres, SSS)" rows="3" placeholder="Çalışma saatleri: Her gün 11:00 - 22:30&#10;Adres: Mahalle, Cadde, İlçe/Şehir&#10;Öne çıkan ürün: Fiyat TL" value=${waBizCtx} onInput=${(e) => setWaBizCtx(e.target.value)}></textarea>
                    <div class="pc-actions-row">
                      <button type="button" class="btn g s" onClick=${() => setWaBizCtx("Çalışma saatleri: Her gün 11:00 - 22:30\nAdres: Örnek Mah. Merkez Cad. No:1, İstanbul\nÖne çıkan ürünler:\n- Ana Ürün 1: 490 TL\n- Yan Ürün: 180 TL\nNot: Kesin sipariş ve rezervasyon onayı ekip tarafından verilir.")}>Örnek Şablon Doldur</button>
                    </div>
                    ${chData?.webhookUrls?.whatsapp && html`
                      <div class="pc-actions-row">
                        <code class="pc-mono" style=${{ fontSize: "11px", wordBreak: "break-all", flex: 1 }}>${chData.webhookUrls.whatsapp}</code>
                        <button type="button" class="btn g s" onClick=${() => copy(chData.webhookUrls.whatsapp, "WhatsApp webhook URL kopyalandı")}>Kopyala</button>
                      </div>
                    `}
                    <div class="pc-actions-row">
                      <button type="submit" class="btn s" disabled=${busy === "ch-wa-save"}>WhatsApp Kaydet</button>
                      <button type="button" class="btn g s" disabled=${busy === "ch-sim-whatsapp"} onClick=${() => simulateChannelInbound("whatsapp")}>Örnek Mesaj Simüle Et</button>
                    </div>
                  </form>

                  <form class="pc-card" onSubmit=${saveTelegramConfig} style=${{ gap: "8px" }}>
                    <div class="pc-card-head">
                      <h3>Telegram Bot</h3>
                      <span class=${"pc-badge " + (chData?.channels?.telegram?.enabled ? "ok" : "")}>${chData?.channels?.telegram?.enabled ? "Açık" : "Kapalı"}</span>
                    </div>
                    <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                      <input type="checkbox" aria-label="Telegram kanalını etkinleştir" checked=${tgEnabled} onChange=${(e) => setTgEnabled(e.target.checked)} />
                      Kanalı etkinleştir
                    </label>
                    <input class="pc-in" aria-label="Telegram bot kullanıcı adı" placeholder="Bot kullanıcı adı (ör. ornek_b2b_bot)" value=${tgBotUser} onInput=${(e) => setTgBotUser(e.target.value)} />
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="Telegram Bot Token" placeholder=${chData?.channels?.telegram?.secrets?.hasBotToken ? `Bot Token (${chData.channels.telegram.secrets.botTokenHint})` : "Bot Token (123456:ABC...)"} value=${tgBotTok} onInput=${(e) => setTgBotTok(e.target.value)} />
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="Telegram Webhook Secret" placeholder=${chData?.channels?.telegram?.secrets?.hasWebhookSecret ? `Webhook Secret (${chData.channels.telegram.secrets.webhookSecretHint})` : "Webhook Secret (boşsa otomatik üretilir)"} value=${tgWebhookSec} onInput=${(e) => setTgWebhookSec(e.target.value)} />
                    ${chData?.webhookUrls?.telegram && html`
                      <div class="pc-actions-row">
                        <code class="pc-mono" style=${{ fontSize: "11px", wordBreak: "break-all", flex: 1 }}>${chData.webhookUrls.telegram}</code>
                        <button type="button" class="btn g s" onClick=${() => copy(chData.webhookUrls.telegram, "Telegram webhook URL kopyalandı")}>Kopyala</button>
                      </div>
                    `}
                    <div class="pc-actions-row">
                      <button type="submit" class="btn s" disabled=${busy === "ch-tg-save"}>Telegram Kaydet</button>
                      <button type="button" class="btn g s" disabled=${busy === "ch-tg-wh" || !chData?.channels?.telegram?.secrets?.hasBotToken} onClick=${registerTelegramWebhook}>Webhook Kaydet</button>
                      <button type="button" class="btn g s" disabled=${busy === "ch-sim-telegram"} onClick=${() => simulateChannelInbound("telegram")}>Örnek Mesaj Simüle Et</button>
                    </div>
                  </form>
                </div>

                <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                    <b style=${{ fontSize: "12px" }}>Canlı Gelen Kutusu (${chConvs.length})</b>
                    <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                      <input type="checkbox" aria-label="Simülasyon modunda gönder (dry-run)" checked=${chDryRun} onChange=${(e) => setChDryRun(e.target.checked)} />
                      Simülasyon (dry-run)
                    </label>
                  </div>
                  ${chConvs.length === 0 ? html`
                    <p class="pc-help">Henüz gelen konuşma yok. Yukarıdan örnek WhatsApp veya Telegram mesajı simüle ederek akışı hemen deneyebilirsin.</p>
                  ` : html`
                    <div class="pc-actions-row" role="tablist" aria-label="Kanal konuşmaları">
                      ${chConvs.map((cv) => html`
                        <button key=${cv.id} type="button" role="tab" aria-selected=${chActiveConvId === cv.id} class=${chActiveConvId === cv.id ? "btn s" : "btn g s"} onClick=${() => openChannelThread(cv.id)}>
                          [${cv.channel === "whatsapp" ? "WA" : "TG"}] ${cv.display_name || cv.external_thread_id}${cv.unread_count > 0 ? ` (${cv.unread_count})` : ""}
                        </button>
                      `)}
                    </div>
                  `}

                  ${chThread?.conversation && html`
                    <div class="pc-card" style=${{ gap: "8px" }}>
                      <div class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                        <div>
                          <b>${chThread.contact?.display_name || chThread.conversation.external_thread_id}</b>
                          <span class="pc-help"> · ${chThread.conversation.channel} · ${chThread.contact?.phone || chThread.contact?.username || chThread.conversation.external_thread_id}</span>
                        </div>
                        <select class="pc-in" aria-label="CRM müşteri aşaması" style=${{ width: "auto" }} value=${chThread.contact?.crm_stage || "lead"} onChange=${(e) => updateContactStage(chThread.contact.id, e.target.value)}>
                          <option value="lead">Potansiyel (lead)</option>
                          <option value="qualified">Nitelikli (qualified)</option>
                          <option value="customer">Müşteri (customer)</option>
                          <option value="order_active">Sipariş Aktif</option>
                        </select>
                      </div>

                      <div style=${{ display: "flex", flexDirection: "column", gap: "6px", maxHeight: "180px", overflow: "auto" }}>
                        ${(chThread.messages || []).map((m) => html`
                          <div key=${m.id} style=${{ padding: "6px 10px", borderRadius: "8px", background: m.direction === "outbound" ? "rgba(37,99,235,0.08)" : "rgba(15,23,42,0.05)", fontSize: "12px" }}>
                            <b>${m.direction === "outbound" ? "Temsilci" : (m.sender_name || "Müşteri")}</b>
                            <span class="pc-help"> (${m.status}${m.ai_generated ? " · AI" : ""})</span>: ${m.body}
                          </div>
                        `)}
                      </div>

                      ${(chThread.drafts || []).filter((d) => d.status === "pending").map((d) => html`
                        <div key=${d.id} class="pc-actions-row" style=${{ justifyContent: "space-between", fontSize: "12px" }}>
                          <span><b>Bekleyen Taslak (${d.source}):</b> ${d.body}</span>
                          <div class="pc-actions-row">
                            <button type="button" class="btn g s" onClick=${() => setChReplyText(d.body)}>Kutuya Al</button>
                            <button type="button" class="btn g s" disabled=${busy === "ch-disc-" + d.id} onClick=${() => discardChannelDraft(d.id)}>İptal</button>
                          </div>
                        </div>
                      `)}

                      <textarea class="pc-ta" aria-label="Kanal yanıt metni" rows="3" placeholder="Onaylayıp göndereceğin yanıtı yaz veya AI taslak üret…" value=${chReplyText} onInput=${(e) => setChReplyText(e.target.value)}></textarea>
                      <div class="pc-actions-row">
                        <button type="button" class="btn g s" disabled=${busy === "ch-draft"} onClick=${generateChannelAiDraft}>
                          <${Icon} n="sparkles" s=${13}/> ${busy === "ch-draft" ? "Taslak Hazırlanıyor…" : "AI Taslak Üret"}
                        </button>
                        <button type="button" class="btn s" disabled=${busy === "ch-send" || !chReplyText.trim()} onClick=${() => { const pend = (chThread.drafts || []).find((d) => d.status === "pending"); sendChannelReply(pend?.id || ""); }}>
                          <${Icon} n="check" s=${13}/> ${busy === "ch-send" ? "Gönderiliyor…" : (chDryRun ? "Onayla ve Simüle Gönder" : "Onayla ve Gönder")}
                        </button>
                      </div>
                    </div>
                  `}
                </div>
              </section>

              <section class="pc-card" id="pc-fn-secrets-card" aria-label="Özel sunucu API rotaları ve şifreli gizli anahtarlar">
                <div class="pc-card-head">
                  <h3><${Icon} n="lock" s=${15}/> Özel Sunucu API & Gizli Anahtarlar (.env)</h3>
                  <span class=${"pc-badge " + ((appRoutes.length || appSecrets.length) ? "ok" : "accent")}>
                    ${appRoutes.length} rota · ${appSecrets.length} anahtar
                  </span>
                </div>
                <p class="pc-help">Üçüncü parti gizli anahtarları (Resend, Slack, Stripe, iyzico vb.) AES-256-GCM şifreli sakla. Değerler asla istemciye, <code>.env.example</code> dosyasına veya yanıtlara düz metin dönmez; rotalar <code>window.GitmappFn.call("rota-adi", payload)</code> ile <code>/_fn/:ad</code> üzerinden çağrılır.</p>

                <div style=${{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style=${{ fontWeight: 600, fontSize: "12px" }}>Gizli Anahtarlar (.env)</div>
                  ${appSecrets.length > 0 && html`
                    <div style=${{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      ${appSecrets.map((s) => html`
                        <div key=${s.key} class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                          <span style=${{ fontFamily: "monospace", fontSize: "12px" }}><b>${s.key}</b> <span class="pc-help">${s.hint}</span></span>
                          <button type="button" class="btn g s" disabled=${busy === "sec-del-" + s.key} onClick=${() => removeSecret(s.key)}>Sil</button>
                        </div>
                      `)}
                    </div>
                  `}
                  <form class="pc-grid-2" onSubmit=${saveSecret}>
                    <input class="pc-in" aria-label="Gizli anahtar adı" placeholder="ör. RESEND_API_KEY" value=${secretKeyIn} onInput=${(e) => setSecretKeyIn(e.target.value.toUpperCase())} />
                    <div class="pc-actions-row" style=${{ flexWrap: "nowrap" }}>
                      <input class="pc-in" aria-label="Gizli anahtar değeri" type="password" autocomplete="new-password" placeholder="Gizli değer (şifreli saklanır)" value=${secretValIn} onInput=${(e) => setSecretValIn(e.target.value)} style=${{ flex: 1 }} />
                      <button type="submit" class="btn s" disabled=${busy === "sec-save"}>Ekle</button>
                    </div>
                  </form>
                </div>

                <div style=${{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  <div style=${{ fontWeight: 600, fontSize: "12px" }}>Özel Sunucu API Rotaları (/_fn/:ad)</div>
                  ${appRoutes.length > 0 && html`
                    <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      ${appRoutes.map((rt) => html`
                        <div key=${rt.name} class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                          <span style=${{ fontSize: "12px" }}>
                            <code>${rt.method} /_fn/${rt.name}</code>
                            <span class="pc-badge" style=${{ marginLeft: "6px" }}>${rt.kind}</span>
                            <span class="pc-help" style=${{ marginLeft: "6px" }}>${rt.authMode}</span>
                          </span>
                          <div class="pc-actions-row">
                            <button type="button" class="btn g s" disabled=${busy === "rt-test-" + rt.name} onClick=${() => testRoute(rt.name)}>Test</button>
                            <button type="button" class="btn g s" disabled=${busy === "rt-del-" + rt.name} onClick=${() => removeRoute(rt.name)}>Sil</button>
                          </div>
                        </div>
                      `)}
                    </div>
                  `}
                  <form style=${{ display: "flex", flexDirection: "column", gap: "8px" }} onSubmit=${saveRoute}>
                    <div class="pc-grid-2">
                      <input class="pc-in" aria-label="Rota adı" placeholder="ör. send-email" value=${rtNameIn} onInput=${(e) => setRtNameIn(e.target.value.toLowerCase())} />
                      <select class="pc-sel" aria-label="Rota türü" value=${rtKindIn} onChange=${(e) => setRtKindIn(e.target.value)}>
                        <option value="http_proxy">HTTP Proxy (HTTPS dış API)</option>
                        <option value="db_action">Veritabanı Eylemi / Webhook</option>
                      </select>
                      <select class="pc-sel" aria-label="Rota yetki modu" value=${rtAuthIn} onChange=${(e) => setRtAuthIn(e.target.value)}>
                        <option value="user">Girişli kullanıcı (user)</option>
                        <option value="org_member">Org üyesi (org_member)</option>
                        <option value="org_admin">Org yönetici (org_admin)</option>
                        <option value="public">Herkese açık (public / webhook)</option>
                      </select>
                      <select class="pc-sel" aria-label="HTTP metodu" value=${rtMethodIn} onChange=${(e) => setRtMethodIn(e.target.value)}>
                        <option value="POST">POST</option>
                        <option value="GET">GET</option>
                        <option value="PUT">PUT</option>
                        <option value="PATCH">PATCH</option>
                        <option value="DELETE">DELETE</option>
                      </select>
                    </div>
                    ${rtKindIn === "http_proxy" ? html`
                      <input class="pc-in" aria-label="Hedef HTTPS URL" placeholder="https://api.resend.com/emails" value=${rtTargetIn} onInput=${(e) => setRtTargetIn(e.target.value)} />
                      <textarea class="pc-ta" aria-label="Proxy başlıkları JSON" rows="2" placeholder='{"Authorization":"Bearer {{secret.RESEND_API_KEY}}"}' value=${rtHeadersIn} onInput=${(e) => setRtHeadersIn(e.target.value)}></textarea>
                      <textarea class="pc-ta" aria-label="Proxy gövde şablonu JSON" rows="2" placeholder='(isteğe bağlı) {"to":"{{body.to}}","subject":"{{body.subject}}"}' value=${rtBodyTplIn} onInput=${(e) => setRtBodyTplIn(e.target.value)}></textarea>
                    ` : html`
                      <div class="pc-grid-2">
                        <select class="pc-sel" aria-label="Veritabanı eylemi" value=${rtDbActionIn} onChange=${(e) => setRtDbActionIn(e.target.value)}>
                          <option value="webhook_ingest">webhook_ingest</option>
                          <option value="record_with_audit">record_with_audit</option>
                          <option value="increment_counter">increment_counter</option>
                        </select>
                        <input class="pc-in" aria-label="Koleksiyon veya KV anahtarı" placeholder=${rtDbActionIn === "increment_counter" ? "KV sayaç anahtarı" : "Koleksiyon (ör. org_events)"} value=${rtColIn} onInput=${(e) => setRtColIn(e.target.value)} />
                      </div>
                    `}
                    <div class="pc-actions-row">
                      <button type="submit" class="btn s" disabled=${busy === "rt-save"}>Rota Kaydet</button>
                    </div>
                  </form>
                  ${rtTestResult && html`
                    <pre class="pub-log" style=${{ maxHeight: "160px", overflow: "auto" }}>${JSON.stringify(rtTestResult, null, 2)}</pre>
                  `}
                  ${routeLogs.length > 0 && html`
                    <details class="rel-hist">
                      <summary>Son rota çağrı günlükleri (${routeLogs.length})</summary>
                      <pre class="pub-log">${routeLogs.slice(0, 15).map((l) => `${l.method} /_fn/${l.routeName} → ${l.status} (${l.durationMs} ms)${l.error ? " · " + l.error : ""}`).join("\n")}</pre>
                    </details>
                  `}
                </div>
              </section>

              <section class="pc-card" id="pc-billing-plans-card" aria-label="SaaS abonelik planları ve kota yönetimi">
                <div class="pc-card-head">
                  <h3><${Icon} n="layers" s=${15}/> SaaS Abonelik Planları & Kota (Stripe / iyzico)</h3>
                  <span class=${"pc-badge " + (billingPlans.length ? "ok" : "accent")}>
                    ${billingPlans.length} plan · ${activeSubsCount} aktif abonelik
                  </span>
                </div>
                <p class="pc-help">Plan tanımlandığında organizasyonların üye, kayıt ve günlük API çağrı limitleri sunucuda <code>402 QUOTA_EXCEEDED</code> ile zorlanır. Ödemeler <code>STRIPE_SECRET_KEY</code> / <code>IYZICO_API_KEY</code> gizli anahtarları üzerinden yürür; canlı yayında doğrulanmamış test ödemesi kapalıdır.</p>
                <div class="pc-actions-row">
                  <button type="button" class="btn g s" disabled=${busy === "pl-seed"} onClick=${seedDefaultBillingPlans}>
                    <${Icon} n="sparkles" s=${13}/> Varsayılan Planları Oluştur (Free / Pro / Enterprise)
                  </button>
                  ${billingWebhooks.stripe && html`
                    <button type="button" class="btn g s" onClick=${() => copy(billingWebhooks.stripe, "Stripe webhook URL kopyalandı")}>
                      <${Icon} n="copy" s=${12}/> Stripe Webhook
                    </button>
                  `}
                  ${billingWebhooks.iyzico && html`
                    <button type="button" class="btn g s" onClick=${() => copy(billingWebhooks.iyzico, "iyzico webhook URL kopyalandı")}>
                      <${Icon} n="copy" s=${12}/> iyzico Webhook
                    </button>
                  `}
                </div>
                ${billingPlans.length > 0 && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    ${billingPlans.map((p) => html`
                      <div key=${p.code} class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                        <span style=${{ fontSize: "12px" }}>
                          <b>${p.name}</b> <code>${p.code}</code>
                          · ${(p.priceCents / 100).toFixed(2)} ${p.currency}/${p.interval === "year" ? "yıl" : p.interval === "one_time" ? "tek" : "ay"}
                          · <span class="pc-help">${p.maxMembers} üye · ${p.maxRecords} kayıt · ${p.maxFnCallsDay} API/gün</span>
                        </span>
                        <button type="button" class="btn g s" disabled=${busy === "pl-del-" + p.code} onClick=${() => removeBillingPlan(p.code)}>Sil</button>
                      </div>
                    `)}
                  </div>
                `}
                <form style=${{ display: "flex", flexDirection: "column", gap: "8px" }} onSubmit=${saveBillingPlan}>
                  <div class="pc-grid-2">
                    <input class="pc-in" aria-label="Plan kodu" placeholder="Plan kodu (ör. team)" value=${plCodeIn} onInput=${(e) => setPlCodeIn(e.target.value.toLowerCase())} />
                    <input class="pc-in" aria-label="Plan adı" placeholder="Plan adı (ör. Ekip)" value=${plNameIn} onInput=${(e) => setPlNameIn(e.target.value)} />
                    <input class="pc-in" aria-label="Fiyat (kuruş/cent)" type="number" min="0" placeholder="49900 (= 499.00)" value=${plPriceIn} onInput=${(e) => setPlPriceIn(e.target.value)} />
                    <select class="pc-sel" aria-label="Para birimi" value=${plCurrIn} onChange=${(e) => setPlCurrIn(e.target.value)}>
                      <option value="TRY">TRY</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                    <input class="pc-in" aria-label="Maksimum üye" type="number" min="1" placeholder="Üye limiti" value=${plMembersIn} onInput=${(e) => setPlMembersIn(e.target.value)} />
                    <input class="pc-in" aria-label="Maksimum kayıt" type="number" min="1" placeholder="Kayıt limiti" value=${plRecordsIn} onInput=${(e) => setPlRecordsIn(e.target.value)} />
                    <input class="pc-in" aria-label="Günlük API limiti" type="number" min="0" placeholder="Günlük API limiti" value=${plFnCallsIn} onInput=${(e) => setPlFnCallsIn(e.target.value)} />
                    <input class="pc-in" aria-label="Stripe Price ID" placeholder="Stripe price_... (isteğe bağlı)" value=${plStripeIdIn} onInput=${(e) => setPlStripeIdIn(e.target.value)} />
                  </div>
                  <div class="pc-actions-row">
                    <input class="pc-in" aria-label="iyzico Plan Kodu" placeholder="iyzico plan kodu (isteğe bağlı)" value=${plIyzicoCodeIn} onInput=${(e) => setPlIyzicoCodeIn(e.target.value)} style=${{ flex: 1 }} />
                    <button type="submit" class="btn s" disabled=${busy === "pl-save"}>Planı Kaydet</button>
                  </div>
                </form>
              </section>

              <section class="pc-card" id="pc-storage-cron-card" aria-label="SaaS dosya depolama ve zamanlanmış görevler">
                <div class="pc-card-head">
                  <h3><${Icon} n="folder" s=${15}/> Dosya Depolama & Zamanlanmış Görevler (Cron)</h3>
                  <span class=${"pc-badge " + (appFiles.length || cronJobs.length ? "ok" : "accent")}>
                    ${appFiles.length} dosya · ${(storageTotalBytes / 1024).toFixed(1)} KB · ${cronJobs.length} görev
                  </span>
                </div>
                <p class="pc-help">Güvenli dosya yükleme (<code>/_files</code>, 5 MB dosya / 50 MB uygulama limiti, SVG/HTML engelli, imzalı URL) ve bildirimsel zamanlanmış görevler (<code>/_cron</code>, en sık 5 dk, <code>fn_route</code> / <code>db_cleanup</code> / <code>db_rollup</code>).</p>
                ${appFiles.length > 0 && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <b style=${{ fontSize: "12px" }}>Yüklü Dosyalar</b>
                    ${appFiles.slice(0, 12).map((f) => html`
                      <div key=${f.id} class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                        <span style=${{ fontSize: "12px" }}>
                          <b>${f.filename}</b> <code>${f.mimeType}</code>
                          · <span class="pc-help">${(f.sizeBytes / 1024).toFixed(1)} KB · ${f.visibility}</span>
                        </span>
                        <button type="button" class="btn g s" disabled=${busy === "fil-del-" + f.id} onClick=${() => deleteAppFile(f.id, f.filename)}>Sil</button>
                      </div>
                    `)}
                  </div>
                `}
                <form style=${{ display: "flex", flexDirection: "column", gap: "8px" }} onSubmit=${saveCronJob}>
                  <b style=${{ fontSize: "12px" }}>Zamanlanmış Görev Ekle / Güncelle</b>
                  <div class="pc-grid-2">
                    <input class="pc-in" aria-label="Görev adı" placeholder="Görev adı (ör. gunluk-ozet)" value=${cjNameIn} onInput=${(e) => setCjNameIn(e.target.value.toLowerCase())} />
                    <select class="pc-sel" aria-label="Zamanlama" value=${cjSchedIn} onChange=${(e) => setCjSchedIn(e.target.value)}>
                      <option value="@every_5m">Her 5 dk (@every_5m)</option>
                      <option value="@every_15m">Her 15 dk (@every_15m)</option>
                      <option value="@every_30m">Her 30 dk (@every_30m)</option>
                      <option value="@hourly">Saatlik (@hourly)</option>
                      <option value="@daily">Günlük (@daily)</option>
                      <option value="@weekly">Haftalık (@weekly)</option>
                    </select>
                    <select class="pc-sel" aria-label="Görev türü" value=${cjKindIn} onChange=${(e) => setCjKindIn(e.target.value)}>
                      <option value="db_rollup">Özet Üret (db_rollup)</option>
                      <option value="db_cleanup">Eski Kayıt Temizle (db_cleanup)</option>
                      <option value="fn_route">API Rotası Çağır (fn_route)</option>
                    </select>
                    <input class="pc-in" aria-label="Kaynak koleksiyon veya rota" placeholder=${cjKindIn === "fn_route" ? "Rota adı (ör. send-digest)" : "Kaynak koleksiyon (ör. org_tasks)"} value=${cjTargetIn} onInput=${(e) => setCjTargetIn(e.target.value)} />
                    ${cjKindIn === "db_rollup" && html`
                      <input class="pc-in" aria-label="Hedef koleksiyon" placeholder="Hedef koleksiyon (ör. org_daily_reports)" value=${cjTarget2In} onInput=${(e) => setCjTarget2In(e.target.value)} />
                    `}
                    ${cjKindIn === "db_cleanup" && html`
                      <input class="pc-in" aria-label="Gün eşiği" type="number" min="1" max="3650" placeholder="30 gün" value=${cjDaysIn} onInput=${(e) => setCjDaysIn(e.target.value)} />
                    `}
                  </div>
                  <div class="pc-actions-row">
                    <button type="submit" class="btn s" disabled=${busy === "cj-save"}>Görevi Kaydet</button>
                  </div>
                </form>
                ${cronJobs.length > 0 && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    ${cronJobs.map((j) => html`
                      <div key=${j.name} class="pc-actions-row" style=${{ justifyContent: "space-between" }}>
                        <span style=${{ fontSize: "12px" }}>
                          <b>${j.name}</b> <code>${j.schedule}</code> · ${j.actionKind}
                          · <span class="pc-help">${j.runCount || 0} koşu${j.lastStatus ? " (" + j.lastStatus + ")" : ""}</span>
                        </span>
                        <span class="pc-actions-row">
                          <button type="button" class="btn g s" disabled=${busy === "cj-run-" + j.name} onClick=${() => runCronJobNow(j.name)}>Çalıştır</button>
                          <button type="button" class="btn g s" disabled=${busy === "cj-del-" + j.name} onClick=${() => deleteCronJob(j.name)}>Sil</button>
                        </span>
                      </div>
                    `)}
                  </div>
                `}
                ${cronRuns.length > 0 && html`
                  <div style=${{ display: "flex", flexDirection: "column", gap: "4px" }}>
                    <span class="pc-help"><b>Son Koşular:</b> ${cronRuns.slice(0, 5).map((r) => `${r.status} (${r.durationMs}ms)`).join(" · ")}</span>
                  </div>
                `}
              </section>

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
                <label class="pc-field"><b>Dağıtım Modu</b>
                  <select class="pc-sel" aria-label="VPS dağıtım modu" value=${vpsMode} onChange=${(e) => setVpsMode(e.target.value)} disabled=${deploying}>
                    <option value="auto">Otomatik (Backend algılanırsa Node 22 + SQLite Docker)</option>
                    <option value="fullstack">Tam Yığın (Node.js 22 + SQLite + Docker zorla)</option>
                    <option value="static">Statik (nginx:alpine)</option>
                  </select>
                </label>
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
                  <p class="pc-help">Harici hesap açmadan anında çalışan <code>window.GitmappDB</code>, <code>window.GitmappAuth</code>, <code>window.GitmappOrg</code>, <code>window.GitmappFn</code>, <code>window.GitmappBilling</code>, <code>window.GitmappStorage</code>, <code>window.GitmappCron</code> ve yerleşik <code>window.GitmappAI</code> köprüsü.</p>
                  <div class="pc-actions-row">
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappDbScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappDbScript ? "GitmappDB Aktif" : "GitmappDB Hazır"}
                    </span>
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappAuthScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappAuthScript ? "GitmappAuth Aktif" : "GitmappAuth Hazır"}
                    </span>
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappFnScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappFnScript ? "GitmappFn Aktif" : "GitmappFn Hazır"}
                    </span>
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappBillingScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappBillingScript ? "GitmappBilling Aktif" : "GitmappBilling Hazır"}
                    </span>
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappStorageScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappStorageScript ? "GitmappStorage Aktif" : "GitmappStorage Hazır"}
                    </span>
                    <span class=${"pc-badge " + (hosting?.backend?.hasGitmappCronScript ? "ok" : "")}>
                      ${hosting?.backend?.hasGitmappCronScript ? "GitmappCron Aktif" : "GitmappCron Hazır"}
                    </span>
                  </div>
                  <div class="pc-help">
                    Kayıtlı kullanıcı: <b>${hosting?.backend?.gitmappAuthUsers || 0} / ${hosting?.backend?.gitmappAuthUserLimit || 5000}</b>
                    · Koleksiyon kaydı: <b>${hosting?.backend?.gitmappDbRecords || 0} / ${hosting?.backend?.gitmappDbRecordLimit || 2000}</b> (${hosting?.backend?.gitmappDbCollections || 0} koleksiyon)
                    · KV anahtar: <b>${hosting?.backend?.gitmappDbKeys || 0} / ${hosting?.backend?.gitmappDbLimit || 200}</b>
                    · API rota: <b>${hosting?.backend?.routeCount || 0}</b> · Gizli anahtar: <b>${hosting?.backend?.secretCount || 0}</b>
                    · Plan: <b>${hosting?.backend?.planCount || 0}</b> · Aktif abonelik: <b>${hosting?.backend?.activeSubscriptionCount || 0}</b>
                    · Dosya: <b>${hosting?.backend?.fileCount || 0}</b> (${((hosting?.backend?.storageBytes || 0) / 1024).toFixed(1)} KB) · Cron görev: <b>${hosting?.backend?.cronJobCount || 0}</b>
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

                <section class="pc-card" id="pc-supabase-mgmt-card" aria-label="Supabase Management API otomasyonu">
                  <div class="pc-card-head">
                    <h3><${Icon} n="server" s=${15}/> Supabase Management API (Migrasyon, RLS & Edge Functions)</h3>
                    <span class=${"pc-badge " + (sbStatus?.connected ? "ok" : "accent")}>
                      ${sbStatus?.connected ? `Bağlı (${sbStatus.authMode || "oauth"}${sbStatus.tokenHint ? " · " + sbStatus.tokenHint : ""})` : "Bağlı değil"}
                    </span>
                  </div>
                  <p class="pc-help">OAuth veya Personal Access Token (<code>sbp_...</code>) ile SQL migrasyonu uygula, RLS açıklarını denetle, Edge Function yayınla ve proje gizli anahtarlarını yönet. Tüm yazma işlemleri açık <code>confirm: true</code> onayı ister.</p>

                  <form class="pc-actions-row" onSubmit=${connectSupabasePat}>
                    <input class="pc-in" type="password" autocomplete="new-password" aria-label="Supabase Personal Access Token" placeholder=${sbStatus?.connected ? "Token bağlı (değiştirmek için sbp_... gir)" : "Supabase Personal Access Token (sbp_...)"} value=${sbPatIn} onInput=${(e) => setSbPatIn(e.target.value)} style=${{ flex: "1 1 240px" }} />
                    <button type="submit" class="btn s" disabled=${busy === "sb-pat" || !sbPatIn.trim()}>Token ile Bağlan</button>
                    ${sbStatus?.connected && html`
                      <button type="button" class="btn g s" disabled=${busy === "sb-disc"} onClick=${disconnectSupabaseCred}>Bağlantıyı Kes</button>
                    `}
                    ${sbStatus?.connected && activeSupabaseRef && html`
                      <button type="button" class="btn g s" onClick=${() => loadSupabaseOverview(activeSupabaseRef)}>Özeti Yenile</button>
                    `}
                  </form>

                  ${!activeSupabaseRef && html`
                    <p class="pc-help">Otomasyon işlemlerini kullanmak için yukarıdan bir proje seç veya <code>https://&lt;ref&gt;.supabase.co</code> adresini gir.</p>
                  `}

                  ${sbStatus?.connected && activeSupabaseRef && html`
                    <div style=${{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <div class="pc-card" style=${{ gap: "8px" }}>
                        <div class="pc-card-head">
                          <h3>1. SQL Migrasyonu & Çalışma Alanı Aktarımı</h3>
                          <span class="pc-badge">${activeSupabaseRef}</span>
                        </div>
                        <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                          <input type="checkbox" aria-label="Tablolarda RLS etkinleştir" checked=${sbMigRls} onChange=${(e) => setSbMigRls(e.target.checked)} />
                          Oluşturulan tablolarda otomatik RLS etkinleştir
                        </label>
                        <div class="pc-actions-row">
                          <button type="button" class="btn s" disabled=${busy === "sb-mig-ws" || !wsSummary.migrations} onClick=${runSupabaseWorkspaceMigrate}>
                            ${busy === "sb-mig-ws" ? "Aktarılıyor…" : `Çalışma Alanı db/*.sql’i Supabase’e Uygula (${wsSummary.migrations})`}
                          </button>
                        </div>
                        <input class="pc-in" aria-label="Supabase migrasyon adı" placeholder="Migrasyon adı (ör. 001_b2b)" value=${sbMigName} onInput=${(e) => setSbMigName(e.target.value)} />
                        <textarea class="pc-ta" aria-label="Supabase SQL migrasyon kodu" rows="4" style=${{ fontFamily: "monospace", fontSize: "12px" }} placeholder="CREATE TABLE IF NOT EXISTS public.items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL);" value=${sbMigSql} onInput=${(e) => setSbMigSql(e.target.value)}></textarea>
                        <div class="pc-actions-row">
                          <button type="button" class="btn g s" disabled=${busy === "sb-mig-sql" || !sbMigSql.trim()} onClick=${() => runSupabaseCustomMigrate()}>
                            ${busy === "sb-mig-sql" ? "Uygulanıyor…" : "SQL Migrasyonunu Uygula"}
                          </button>
                        </div>
                      </div>

                      <div class="pc-card" style=${{ gap: "8px" }}>
                        <div class="pc-card-head">
                          <h3>2. RLS Güvenlik Denetimi</h3>
                          <div class="pc-actions-row">
                            <button type="button" class="btn g s" disabled=${busy === "sb-rls"} onClick=${runSupabaseRlsAudit}>
                              ${busy === "sb-rls" ? "Denetleniyor…" : "RLS Denetimi Çalıştır"}
                            </button>
                            ${sbRlsReport?.fixSql && html`
                              <button type="button" class="btn s" disabled=${busy === "sb-mig-sql"} onClick=${() => runSupabaseCustomMigrate(sbRlsReport.fixSql, "rls_fix_" + Date.now())}>
                                Eksik RLS’leri Tek Tıkla Etkinleştir
                              </button>
                            `}
                          </div>
                        </div>
                        ${sbRlsReport?.summary && html`
                          <div class="pc-actions-row">
                            <span class=${"pc-badge " + (sbRlsReport.summary.critical > 0 ? "err" : "ok")}>
                              ${sbRlsReport.summary.total} tablo · ${sbRlsReport.summary.ok} güvenli · ${sbRlsReport.summary.warn} politikasız · ${sbRlsReport.summary.critical} kritik açık
                            </span>
                          </div>
                        `}
                        ${(sbRlsReport?.tables || []).length > 0 && html`
                          <div style=${{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            ${sbRlsReport.tables.map((t) => html`
                              <span key=${t.tableName} class=${"pc-badge " + (t.status === "critical" ? "err" : t.status === "warn" ? "warn" : "ok")}>
                                ${t.tableName}: ${t.rlsEnabled ? `RLS (${t.policyCount} politika)` : "RLS KAPALI"}
                              </span>
                            `)}
                          </div>
                        `}
                      </div>

                      <form class="pc-card" onSubmit=${deploySupabaseEdgeFn} style=${{ gap: "8px" }}>
                        <div class="pc-card-head">
                          <h3>3. Edge Function Dağıtımı</h3>
                          <span class="pc-badge">${(sbOverview?.functions || []).length} yüklü</span>
                        </div>
                        <div class="pc-grid-2">
                          <select class="pc-sel" aria-label="Edge Function şablonu" value=${sbFnTpl} onChange=${(e) => {
                            const id = e.target.value;
                            setSbFnTpl(id);
                            const found = sbFnTemplates.find((t) => t.id === id);
                            if (found) { setSbFnSlug(found.id); setSbFnCode(found.code || ""); setSbFnVerifyJwt(found.verifyJwt !== false); }
                          }}>
                            <option value="hello-auth">Doğrulamalı REST API (JWT)</option>
                            <option value="whatsapp-webhook">WhatsApp Cloud API Webhook</option>
                            <option value="telegram-webhook">Telegram Bot Webhook</option>
                          </select>
                          <input class="pc-in" aria-label="Edge Function adı" placeholder="slug (ör. whatsapp-webhook)" value=${sbFnSlug} onInput=${(e) => setSbFnSlug(e.target.value.toLowerCase())} />
                        </div>
                        <label style=${{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
                          <input type="checkbox" aria-label="JWT doğrulaması zorunlu" checked=${sbFnVerifyJwt} onChange=${(e) => setSbFnVerifyJwt(e.target.checked)} />
                          JWT doğrulaması zorunlu (webhook uçları için kapalı tut)
                        </label>
                        <textarea class="pc-ta" aria-label="Edge Function TypeScript kodu" rows="5" style=${{ fontFamily: "monospace", fontSize: "12px" }} placeholder="Deno.serve(() => Response.json({ ok: true }));" value=${sbFnCode} onInput=${(e) => setSbFnCode(e.target.value)}></textarea>
                        <div class="pc-actions-row">
                          <button type="submit" class="btn s" disabled=${busy === "sb-fn-dep" || !sbFnSlug.trim()}>
                            ${busy === "sb-fn-dep" ? "Yayınlanıyor…" : "Edge Function Yayınla"}
                          </button>
                        </div>
                        ${(sbOverview?.functions || []).length > 0 && html`
                          <div style=${{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            ${sbOverview.functions.map((f) => html`
                              <button key=${f.slug} type="button" class="btn g s" onClick=${() => copy(`https://${activeSupabaseRef}.supabase.co/functions/v1/${f.slug}`, `${f.slug} URL kopyalandı`)}>
                                ${f.slug} (${f.status || "ACTIVE"} · ${f.verifyJwt ? "JWT" : "public"})
                              </button>
                            `)}
                          </div>
                        `}
                      </form>

                      <form class="pc-card" onSubmit=${saveSupabaseSecret} style=${{ gap: "8px" }}>
                        <div class="pc-card-head">
                          <h3>4. Supabase Gizli Anahtarları (Yalnız Adlar Görünür)</h3>
                          <span class="pc-badge">${(sbOverview?.secrets || []).length} anahtar</span>
                        </div>
                        ${(sbOverview?.secrets || []).length > 0 && html`
                          <div style=${{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                            ${sbOverview.secrets.map((s) => html`<span key=${s.name} class="pc-badge">${s.name}</span>`)}
                          </div>
                        `}
                        <div class="pc-grid-2">
                          <input class="pc-in" aria-label="Supabase gizli anahtar adı" placeholder="ör. WHATSAPP_APP_SECRET" value=${sbSecName} onInput=${(e) => setSbSecName(e.target.value.toUpperCase())} />
                          <input class="pc-in" type="password" autocomplete="new-password" aria-label="Supabase gizli anahtar değeri" placeholder="Gizli değer (dönüşte görünmez)" value=${sbSecVal} onInput=${(e) => setSbSecVal(e.target.value)} />
                        </div>
                        <div class="pc-actions-row">
                          <button type="submit" class="btn s" disabled=${busy === "sb-sec-save" || !sbSecName.trim() || !sbSecVal}>Gizli Anahtarı Gönder</button>
                        </div>
                      </form>
                    </div>
                  `}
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
